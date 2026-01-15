// URLs das APIs
const API_ITENS_CC = 'https://script.google.com/macros/s/AKfycbxrcuiRb9AsvnyIWpbJt7_pH_MEOCvAhloDljuaEAu2JnVXkK_aY7xZv7PanT--FZee/exec';
const API_SALVAR = 'https://script.google.com/macros/s/AKfycbxLCewJL5z71KDz7f0R3AO8QmmDFLYRljhTUkjymCoZSXIlwyT4xAOw8kr4_6KFEHnA/exec';

// === Funções de Loading ===
function showLoading(text = 'Carregando...') {
  if (!document.getElementById('loadingDiv')) {
    const div = document.createElement('div');
    div.id = 'loadingDiv';
    div.style = `
      position: fixed; top:0; left:0; right:0; bottom:0;
      background: rgba(0,0,0,0.5);
      display:flex; justify-content:center; align-items:center;
      font-size:24px; color:#fff; z-index:9999;
    `;
    div.innerText = text;
    document.body.appendChild(div);
  }
}

function hideLoading() {
  const div = document.getElementById('loadingDiv');
  if (div) div.remove();
}

// === Inicialização ===
$(document).ready(async function () {
  showLoading();
  $('#unidade, #centroCusto').select2();
  $('#formPedido :input').prop('disabled', true);

  try {
    await carregarCentroCusto();
    await carregarProdutos();
    adicionarItem(); // primeira linha já adicionada
  } catch (err) {
    console.error('Erro ao carregar dados:', err);
    alert('Erro ao carregar dados da planilha. Recarregue a página.');
  } finally {
    hideLoading();
    $('#formPedido :input').prop('disabled', false);
  }
});

// === Variável global para produtos ===
window.produtosPlanilha = [];

// === Carregar Centro de Custo ===
async function carregarCentroCusto() {
  const response = await fetch(`${API_ITENS_CC}?tipo=centroCusto`);
  const dados = await response.json();

  $('#centroCusto').append('<option value="" disabled selected>Selecione o Desdobramento</option>');
  dados.forEach(c => {
    $('#centroCusto').append(`<option value="${c[1]}">${c[1]}</option>`);
  });
}

// === Carregar produtos da planilha ===
async function carregarProdutos() {
  const response = await fetch(`${API_ITENS_CC}?tipo=itens`);
  const dados = await response.json();
  window.produtosPlanilha = dados.map(p => p[1]);
}

// === Adicionar nova linha de item ===
function adicionarItem() {
  const linha = document.createElement('div');
  linha.classList.add('linha-item');
  linha.style.marginBottom = '5px';
  linha.style.display = 'flex';
  linha.style.gap = '5px';
  linha.style.alignItems = 'center';

  linha.innerHTML = `
  <input type="number" class="quantidade" placeholder="QT" min="1" required>
  <select class="produto" required></select>
  <input type="text" class="obs" placeholder="Obs / Lote">
  <button type="button" class="btn-excluir">🗑</button>
`;

  // linha.innerHTML = `
  //   <input type="number" class="quantidade" placeholder="QT" min="1" required style="width:60px; text-align:center;">
  //   <select class="produto" required style="flex:1"></select>
  //   <input type="text" class="obs" placeholder="Obs / Lote" style="flex:1">
  //   <button type="button" class="btn-excluir">🗑</button>
  // `;

  document.getElementById('itens').appendChild(linha);

  const selectProduto = linha.querySelector('.produto');
  carregarProdutosLinha(selectProduto).then(() => {
    $(selectProduto).select2();
  });

  // Botão excluir linha
  linha.querySelector('.btn-excluir').addEventListener('click', () => linha.remove());
}

// === Preenche produtos em uma linha específica ===
async function carregarProdutosLinha(selectProduto) {
  return new Promise(resolve => {
    selectProduto.innerHTML = '<option value="" disabled selected>Selecione o produto</option>';
    window.produtosPlanilha.forEach(p => {
      selectProduto.innerHTML += `<option value="${p}">${p}</option>`;
    });
    resolve();
  });
}

// === Verifica duplicidade ===
function verificarDuplicados() {
  const valores = [];
  let duplicado = false;

  document.querySelectorAll('.produto').forEach(select => {
    const val = select.value;
    if (!val) return;
    if (valores.includes(val)) duplicado = true;
    else valores.push(val);
  });

  return duplicado;
}

// === Listener global para evitar duplicidade ===
$(document).on('change', '.produto', function () {
  if (verificarDuplicados()) {
    alert('Este item já foi adicionado ao pedido!');
    this.value = '';
    $(this).trigger('change.select2');
  }
});

// === Gera número do pedido automático ===
function gerarNumeroPedido() {
  return 'PED-' + Date.now();
}

// === Envio do formulário ===
$('#formPedido').on('submit', function (e) {
  e.preventDefault();

  // Valida duplicidade antes de enviar
  if (verificarDuplicados()) {
    alert('Existem produtos duplicados no pedido! Corrija antes de enviar.');
    return;
  }

  const itens = [];
  $('.linha-item').each(function () {
    itens.push({
      quantidade: $(this).find('.quantidade').val(),
      produto: $(this).find('.produto').val(),
      obs: $(this).find('.obs').val()
    });
  });

  const pedido = {
    numero: gerarNumeroPedido(),
    unidade: $('#unidade').val(),
    centroCusto: $('#centroCusto').val(),
    solicitante: $('#solicitante').val(),
    telefone: $('#telefone').val(),
    observacao: $('#observacao').val(),
    data: $('#data').val(),
    itens
  };

  showLoading('Salvando pedido...');
  $('#formPedido :input').prop('disabled', true);

  fetch(API_SALVAR, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ pedido })
  })
    .then(res => res.json())
    .then(res => {
      hideLoading();
      $('#formPedido :input').prop('disabled', false);

      if (res.status === "ok") {
        alert(`Pedido #${pedido.numero} salvo com sucesso!`);
        $('#formPedido')[0].reset();
        $('#itens').html('');
        adicionarItem();
        $('#unidade, #centroCusto').val(null).trigger('change');
      } else {
        alert('Erro ao salvar pedido: ' + res.mensagem);
      }
    })
    .catch(err => {
      hideLoading();
      $('#formPedido :input').prop('disabled', false);
      alert('Erro ao salvar pedido: ' + err);
      console.error(err);
    });
});

// Função para validar todos os itens antes de imprimir
function validarAntesImprimir() {
  // =========================
  // 1️⃣ Campos do formulário principal
  // =========================
  const unidade = $('#unidade').val();
  const centroCusto = $('#centroCusto').val();
  const solicitante = $('#solicitante').val().trim();
  const observacao = $('#observacao').val().trim(); // opcional
  const data = $('#data').val();

  if (!unidade) {
    alert('Selecione a Empresa.');
    $('#unidade').focus();
    return;
  }

  if (!centroCusto) {
    alert('Selecione o Desdobramento.');
    $('#centroCusto').focus();
    return;
  }

  if (!solicitante) {
    alert('Informe o Solicitante.');
    $('#solicitante').focus();
    return;
  }

  if (!data) {
    alert('Informe a Data.');
    $('#data').focus();
    return;
  }

  // =========================
  // 2️⃣ Itens do pedido
  // =========================
  const linhas = document.querySelectorAll('.linha-item');

  if (linhas.length === 0) {
    alert('Adicione pelo menos um item.');
    return;
  }

  for (let i = 0; i < linhas.length; i++) {
    const linha = linhas[i];
    const qt = linha.querySelector('.quantidade')?.value;
    const produto = linha.querySelector('.produto')?.value;
    const obs = linha.querySelector('.obs')?.value; // opcional

    if (!qt || qt <= 0) {
      alert(`Quantidade inválida no item ${i + 1}`);
      linha.querySelector('.quantidade').focus();
      return;
    }

    if (!produto) {
      alert(`Produto não selecionado no item ${i + 1}`);
      linha.querySelector('.produto').focus();
      return;
    }

    // OBS não obrigatória, mas mantida para possível futura validação
    /*
    if (!obs || obs.trim() === '') {
      alert(`OBS não preenchida no item ${i + 1}`);
      linha.querySelector('.obs').focus();
      return;
    }
    */
  }

  // =========================
  // 3️⃣ Tudo válido -> imprime PDF
  // =========================
  window.print();
}


