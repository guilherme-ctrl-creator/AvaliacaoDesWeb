const API_URL = 'http://localhost:3000/api/v1';

function mostrarResultado(mensagem, erro = false) {
    const resultado = document.getElementById('resultado');
    resultado.innerText = mensagem;
    resultado.classList.toggle('error', erro);
}

async function requisitar(url, opcoes) {
    const response = await fetch(url, opcoes);
    const data = await response.json();
    if (!response.ok) {
        throw new Error(data.message || 'Não foi possível concluir a operação.');
    }
    return data;
}

function dadosDoFormulario() {
    return {
        id: document.getElementById('id').value,
        produto: document.getElementById('produto').value,
        tipo: document.getElementById('tipo').value,
        quantidade: document.getElementById('quantidade').value,
        responsavel: document.getElementById('responsavel').value
    };
}

async function executarOperacao(url, opcoes) {
    try {
        const data = await requisitar(url, opcoes);
        mostrarResultado(data.message);
        document.getElementById('idMovimentacao').value = '';
        document.getElementById('movimentacaoSelecionada').innerText = '';
        await buscarTodos();
    } catch (erro) {
        mostrarResultado(erro.message, true);
    }
}

async function criar() {
    await executarOperacao(`${API_URL}/pessoa`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(dadosDoFormulario())
    });
}

async function buscarTodos() {
    try {
        const data = await requisitar(`${API_URL}/pessoas`);
        const lista = document.getElementById('listaProdutos');
        const estoque = document.getElementById('estoqueProdutos');
        lista.replaceChildren();
        estoque.replaceChildren();

        data.pessoas.forEach(movimento => {
            const item = document.createElement('li');
            const descricao = document.createElement('span');
            descricao.innerText =
                `Movimentação #${movimento.movimentacaoId} | Produto ${movimento.id} - ${movimento.produto} | ` +
                `${movimento.tipo}: ${movimento.quantidade} | Responsável: ${movimento.responsavel}`;

            const selecionar = document.createElement('button');
            selecionar.type = 'button';
            selecionar.className = 'select-movement';
            selecionar.innerText = 'Selecionar';
            selecionar.addEventListener('click', () => selecionarMovimentacao(movimento));

            item.append(descricao, selecionar);
            lista.appendChild(item);
        });

        data.estoque.forEach(produto => {
            const item = document.createElement('li');
            item.innerText = `ID ${produto.id} - ${produto.produto}: ${produto.quantidade} unidades`;
            estoque.appendChild(item);
        });
    } catch (erro) {
        mostrarResultado(erro.message, true);
    }
}

function selecionarMovimentacao(movimento) {
    document.getElementById('id').value = movimento.id;
    document.getElementById('produto').value = movimento.produto;
    document.getElementById('tipo').value = movimento.tipo;
    document.getElementById('quantidade').value = movimento.quantidade;
    document.getElementById('responsavel').value = movimento.responsavel;
    document.getElementById('idMovimentacao').value = movimento.movimentacaoId;
    document.getElementById('movimentacaoSelecionada').innerText =
        `Movimentação #${movimento.movimentacaoId} selecionada para alterar ou excluir.`;
    mostrarResultado('');
}

async function alterar() {
    const movimentacaoId = document.getElementById('idMovimentacao').value;
    if (!movimentacaoId) {
        mostrarResultado('Selecione uma movimentação na lista antes de alterar.', true);
        return;
    }

    await executarOperacao(`${API_URL}/alterarpessoa/${movimentacaoId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(dadosDoFormulario())
    });
}

async function deletar() {
    const movimentacaoId = document.getElementById('idMovimentacao').value;
    if (!movimentacaoId) {
        mostrarResultado('Selecione uma movimentação na lista antes de excluir.', true);
        return;
    }

    await executarOperacao(`${API_URL}/pessoa/${movimentacaoId}`, {
        method: 'DELETE'
    });
}

document.addEventListener('DOMContentLoaded', buscarTodos);
