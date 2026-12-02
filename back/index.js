import express from 'express';
import db from './repository/index.js';
import cors from 'cors';

const app = express();
app.use(express.json());
app.use(cors());
const port = 3000;
let proximaMovimentacaoId = 1;

function normalizarNome(nome) {
    return nome.trim().toLocaleLowerCase('pt-BR');
}

function validarCampos(campos) {
    if (!campos || typeof campos !== 'object' || Array.isArray(campos)) {
        return { erro: 'Envie os dados da movimentação em formato válido.' };
    }

    const { id, produto, tipo, quantidade, responsavel } = campos;
    const quantidadeNumerica = Number(quantidade);
    if (
        typeof id !== 'string' || !id.trim() ||
        typeof produto !== 'string' || !produto.trim() ||
        typeof responsavel !== 'string' || !responsavel.trim() ||
        !['Entrada', 'Saída'].includes(tipo) ||
        !Number.isSafeInteger(quantidadeNumerica) || quantidadeNumerica <= 0
    ) {
        return { erro: 'Informe ID, produto, tipo, responsável e uma quantidade inteira maior que zero.' };
    }

    return {
        movimento: {
            id: id.trim(),
            produto: produto.trim(),
            tipo,
            quantidade: quantidadeNumerica,
            responsavel: responsavel.trim()
        }
    };
}

function validarNomeProduto(movimento, movimentacoes, ignorarMovimentacaoId) {
    const produtoExistente = movimentacoes.find(item =>
        item.id === movimento.id &&
        item.movimentacaoId !== ignorarMovimentacaoId
    );

    if (produtoExistente && normalizarNome(produtoExistente.produto) !== normalizarNome(movimento.produto)) {
        return `O ID ${movimento.id} já está associado ao produto "${produtoExistente.produto}".`;
    }

    return null;
}

function calcularEstoque(movimentacoes) {
    const estoquePorId = new Map();

    movimentacoes.forEach(movimento => {
        const estoque = estoquePorId.get(movimento.id) || {
            id: movimento.id,
            produto: movimento.produto,
            quantidade: 0
        };
        const fator = movimento.tipo === 'Entrada' ? 1 : -1;
        estoque.quantidade += fator * movimento.quantidade;
        estoquePorId.set(movimento.id, estoque);
    });

    return Array.from(estoquePorId.values());
}

function validarEstoque(movimentacoes) {
    const saldoNegativo = calcularEstoque(movimentacoes).find(item => item.quantidade < 0);
    if (saldoNegativo) {
        return `Estoque insuficiente para "${saldoNegativo.produto}". Saldo atual: ${saldoNegativo.quantidade} unidades.`;
    }

    return null;
}

app.post("/api/v1/pessoa", (req,res) => {
    const resultado = validarCampos(req.body);
    if (resultado.erro) {
        return res.status(400).json({ message: resultado.erro });
    }

    const movimento = resultado.movimento;
    const erroNome = validarNomeProduto(movimento, db);
    if (erroNome) {
        return res.status(409).json({ message: erroNome });
    }

    const erroEstoque = validarEstoque([...db, movimento]);
    if (erroEstoque) {
        return res.status(409).json({ message: erroEstoque });
    }

    movimento.movimentacaoId = proximaMovimentacaoId++;
    db.push(movimento);
    res.status(201).json({
        message: 'Movimentação criada com sucesso.',
        movimentacaoId: movimento.movimentacaoId
    });
});

app.get("/api/v1/pessoas", (req, res) => {
    res.json({ pessoas: db, estoque: calcularEstoque(db) });
});

app.put("/api/v1/alterarpessoa/:id", (req,res) => {
    const movimentacaoId = Number(req.params.id);
    const indice = db.findIndex(item => item.movimentacaoId === movimentacaoId);
    if (indice === -1) {
        return res.status(404).json({ message: 'Movimentação não encontrada.' });
    }

    const resultado = validarCampos(req.body);
    if (resultado.erro) {
        return res.status(400).json({ message: resultado.erro });
    }

    const movimento = {
        ...resultado.movimento,
        movimentacaoId
    };
    const movimentacoesAtualizadas = [...db];
    movimentacoesAtualizadas[indice] = movimento;

    const erroNome = validarNomeProduto(movimento, movimentacoesAtualizadas, movimentacaoId);
    if (erroNome) {
        return res.status(409).json({ message: erroNome });
    }

    const erroEstoque = validarEstoque(movimentacoesAtualizadas);
    if (erroEstoque) {
        return res.status(409).json({ message: erroEstoque });
    }

    db[indice] = movimento;
    res.json({ message: 'Movimentação alterada com sucesso.' });
});

app.delete("/api/v1/pessoa/:id", (req,res) => {
    const movimentacaoId = Number(req.params.id);
    const indice = db.findIndex(item => item.movimentacaoId === movimentacaoId);
    if (indice === -1) {
        return res.status(404).json({ message: 'Movimentação não encontrada.' });
    }

    const movimentacoesAtualizadas = db.filter((_, itemIndice) => itemIndice !== indice);
    const erroEstoque = validarEstoque(movimentacoesAtualizadas);
    if (erroEstoque) {
        return res.status(409).json({
            message: `Não é possível excluir esta movimentação. ${erroEstoque}`
        });
    }

    db.splice(indice, 1);
    res.json({ message: 'Movimentação excluída com sucesso.' });
});

app.listen(port, () => {
    console.log(`Servidor rodando em http://localhost:${port}`);
});