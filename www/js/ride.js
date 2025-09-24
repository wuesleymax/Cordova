const origemInput = document.getElementById('origem');
const destinoInput = document.getElementById('destino');
const origemAutocomplete = document.getElementById('autocomplete-origem');
const destinoAutocomplete = document.getElementById('autocomplete-destino');
const pedirFreteBtn = document.getElementById('pedirFreteBtn');
const veiculoSelect = document.getElementById('veiculo');
const pesoInput = document.getElementById('peso');
const precoDiv = document.getElementById('preco');
const sairBtn = document.getElementById('sairBtn');

let origemCoords = null;
let destinoCoords = null;

function debounce(func, wait) {
  let timeout;
  return function (...args) {
    clearTimeout(timeout);
    timeout = setTimeout(() => func.apply(this, args), wait);
  };
}

async function fetchAddresses(query, container) {
  if (!query) {
    container.style.display = 'none';
    container.innerHTML = '';
    return;
  }

  container.style.display = 'block';
  container.innerHTML = 'Carregando...';

  try {
    const url = `https://photon.komoot.io/api/?q=${encodeURIComponent(query)}&limit=5&lang=en`;  // Alterado para 'en'
    const res = await fetch(url);
    const data = await res.json();

    if (data.features && data.features.length > 0) {
      container.innerHTML = '';
      data.features.forEach((feature) => {
        const item = document.createElement('div');
        item.textContent = feature.properties.name + ', ' + (feature.properties.city || feature.properties.state || '');
        item.dataset.lat = feature.geometry.coordinates[1];  // Garantir que as coordenadas estão sendo atribuídas
        item.dataset.lon = feature.geometry.coordinates[0];
        container.appendChild(item);
      });
      container.style.display = 'block';
    } else {
      container.style.display = 'none';
      container.innerHTML = 'Nenhum endereço encontrado.';
    }
  } catch (error) {
    console.error('Erro na busca de endereços:', error);
    container.style.display = 'none';
    container.innerHTML = 'Erro ao buscar endereços.';
  }
}

origemInput.addEventListener(
  'input',
  debounce(() => fetchAddresses(origemInput.value, origemAutocomplete), 300)
);

destinoInput.addEventListener(
  'input',
  debounce(() => fetchAddresses(destinoInput.value, destinoAutocomplete), 300)
);

function selectAddress(input, container, latLon) {
  input.value = latLon.textContent;
  input.dataset.lat = latLon.dataset.lat;
  input.dataset.lon = latLon.dataset.lon;
  container.style.display = 'none';
}

origemAutocomplete.addEventListener('click', (e) => {
  if (e.target && e.target.nodeName === 'DIV') {
    selectAddress(origemInput, origemAutocomplete, e.target);
  }
});

destinoAutocomplete.addEventListener('click', (e) => {
  if (e.target && e.target.nodeName === 'DIV') {
    selectAddress(destinoInput, destinoAutocomplete, e.target);
  }
});

let map = L.map('map').setView([-24.955, -53.455], 13);
L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
  attribution: '© OpenStreetMap contributors',
}).addTo(map);

let routeLayer = null;

function calculaDistancia(lat1, lon1, lat2, lon2) {
  const R = 6371; // km
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c; // km
}

function calculaPreco(distancia, peso, veiculo) {
  // Exemplo simples: preço base + kg + tipo veículo
  let precoBase = 50;
  let precoPeso = peso * 2;
  let precoDistancia = distancia * 3;
  let fatorVeiculo = 1;

  if (veiculo === 'caminhao') fatorVeiculo = 1.5;
  else if (veiculo === 'caminhonete') fatorVeiculo = 1.2;

  return precoBase + precoPeso + precoDistancia * fatorVeiculo;
}

function desenhaRota(lat1, lon1, lat2, lon2) {
  if (routeLayer) {
    map.removeLayer(routeLayer); // Remove a rota anterior, se houver
  }

  // Usando o Leaflet Routing Machine para criar a rota
  routeLayer = L.Routing.control({
    waypoints: [
      L.latLng(lat1, lon1),  // Coordenadas da origem
      L.latLng(lat2, lon2)    // Coordenadas do destino
    ],
    routeWhileDragging: true,  // Permite arrastar a rota enquanto o usuário move o ponto
    lineOptions: {
      styles: [{ color: 'red', weight: 4, opacity: 0.7 }]  // Personaliza a linha da rota
    }
  }).addTo(map);

  // Adiciona marcadores nos pontos de origem e destino
  L.marker([lat1, lon1]).addTo(map).bindPopup('Origem').openPopup();
  L.marker([lat2, lon2]).addTo(map).bindPopup('Destino').openPopup();

  // Ajusta o mapa para exibir a rota
  map.fitBounds(routeLayer.getBounds(), { padding: [50, 50] });
}

pedirFreteBtn.addEventListener('click', () => {
  // Verifica se os dados estão preenchidos e selecionados
  if (
    !origemInput.dataset.lat ||
    !origemInput.dataset.lon ||
    !destinoInput.dataset.lat ||
    !destinoInput.dataset.lon ||
    !pesoInput.value ||
    pesoInput.value <= 0
  ) {
    alert('Selecione origem e destino da lista e preencha peso válido.');
    return;
  }

  const lat1 = parseFloat(origemInput.dataset.lat);
  const lon1 = parseFloat(origemInput.dataset.lon);
  const lat2 = parseFloat(destinoInput.dataset.lat);
  const lon2 = parseFloat(destinoInput.dataset.lon);

  origemCoords = [lat1, lon1];
  destinoCoords = [lat2, lon2];

  // Calcula distância
  const distancia = calculaDistancia(lat1, lon1, lat2, lon2);

  // Calcula preço
  const peso = parseFloat(pesoInput.value);
  const veiculo = veiculoSelect.value;
  const preco = calculaPreco(distancia, peso, veiculo);

  precoDiv.textContent = `💰 Preço estimado: R$ ${preco.toFixed(2)}`;

  // Desenha rota no mapa
  desenhaRota(lat1, lon1, lat2, lon2);
});

// Botão sair (pode adicionar funcionalidade conforme necessidade)
sairBtn.addEventListener('click', () => {
  window.location.reload();
});
