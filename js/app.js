const app = (function() {
    // Configurações
    const STORAGE_KEY = "listaCompras_v10";
    const CONFIG_KEY = "listaCompras_config";
    const FILTRO_KEY = "listaCompras_filtro";
    
    // Estado da aplicação
    let lista = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
    let historico = [];
    let arquivoSelecionado = null;
    let filtroAtual = localStorage.getItem(FILTRO_KEY) || "todos";
    
    // Configurações padrão
    const CONFIG = {
        autoFocus: true,
        mostrarCategorias: true,
        modoNoturno: false,
        animacoes: true
    };

    // Elementos DOM
    const elementos = {
        lista: document.getElementById('lista'),
        produto: document.getElementById('produto'),
        quantidade: document.getElementById('quantidade'),
        categoria: document.getElementById('categoria'),
        precoUnitario: document.getElementById('preco-unitario'),
        contadorItens: document.getElementById('contador-itens'),
        resumoItens: document.getElementById('resumo-itens'),
        totalGeral: document.getElementById('total-geral'),
        importBackdrop: document.getElementById('import-backdrop'),
        importModal: document.getElementById('import-modal'),
        fileInfo: document.getElementById('file-info'),
        jsonInput: document.getElementById('json-input'),
        filtroStatus: document.getElementById('filtro-status')
    };

    // Inicialização
    function init() {
        carregarConfiguracoes();
        setupEventListeners();
        aplicarFiltro(); // Aplicar filtro salvo
        render();
        atualizarEstatisticas();
        
        // Adicionar exemplo se lista estiver vazia
        if (lista.length === 0) {
            adicionarExemplo();
        }
        
        // Registrar Service Worker
        if ('serviceWorker' in navigator) {
            navigator.serviceWorker.register('service-worker.js')
                .then(() => console.log('Service Worker registrado'))
                .catch(err => console.error('SW erro:', err));
        }
    }

    // Event Listeners
    function setupEventListeners() {
        // Enter para adicionar item
        elementos.produto.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') adicionarItem();
        });
        
        elementos.precoUnitario.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') adicionarItem();
        });

        // Atalhos de teclado
        document.addEventListener('keydown', (e) => {
            if (e.ctrlKey && e.key === 'z') {
                e.preventDefault();
                desfazer();
            }
            if (e.key === 'Escape') {
                fecharImportModal();
            }
        });

        // Fecha modal ao clicar no backdrop
        elementos.importBackdrop.addEventListener('click', fecharImportModal);
        
        // Previne que o modal feche ao clicar dentro dele
        elementos.importModal.addEventListener('click', (e) => {
            e.stopPropagation();
        });

        // Configurar filtro salvo
        if (elementos.filtroStatus) {
            elementos.filtroStatus.value = filtroAtual;
        }
    }

    // Função de Filtro
    function aplicarFiltro() {
        if (elementos.filtroStatus) {
            filtroAtual = elementos.filtroStatus.value;
            localStorage.setItem(FILTRO_KEY, filtroAtual);
        }
        
        render();
        atualizarEstatisticas();
    }

    function obterListaFiltrada() {
        if (filtroAtual === "todos") {
            return lista;
        } else if (filtroAtual === "pendentes") {
            return lista.filter(item => !item.comprado);
        } else if (filtroAtual === "comprados") {
            return lista.filter(item => item.comprado);
        }
        return lista;
    }

    // Gerenciamento de Estado
    function salvarHistorico() {
        historico.push(JSON.parse(JSON.stringify(lista)));
        if (historico.length > 10) historico.shift();
    }

    function desfazer() {
        if (historico.length > 0) {
            lista = historico.pop();
            salvar();
            aplicarFiltro();
            mostrarNotificacao('Última ação desfeita', 'info');
        }
    }

    function salvar() {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(lista));
    }

    function carregarConfiguracoes() {
        const configSalva = localStorage.getItem(CONFIG_KEY);
        if (configSalva) {
            Object.assign(CONFIG, JSON.parse(configSalva));
            
            // Aplicar modo noturno se necessário
            if (CONFIG.modoNoturno) {
                document.body.classList.add('dark-mode');
            }
        }
    }

    function salvarConfiguracoes() {
        localStorage.setItem(CONFIG_KEY, JSON.stringify(CONFIG));
    }

    // Operações com Itens
    function adicionarItem() {
        const nome = elementos.produto.value.trim();
        const qtd = parseInt(elementos.quantidade.value) || 1;
        const categoria = elementos.categoria.value;
        const precoInput = elementos.precoUnitario.value.trim();

        if (!nome) {
            elementos.produto.classList.add('shake');
            setTimeout(() => elementos.produto.classList.remove('shake'), 500);
            return;
        }

        salvarHistorico();

        const preco = precoInput ? parseFloat(precoInput.replace(',', '.')) : 0;

        lista.push({
            id: Date.now(),
            nome: nome,
            qtd: qtd,
            categoria: categoria,
            preco: preco,
            comprado: false,
            dataCriacao: new Date().toISOString()
        });

        salvar();
        aplicarFiltro();

        // Reset do formulário
        elementos.produto.value = '';
        elementos.quantidade.value = '1';
        elementos.categoria.value = '';
        elementos.precoUnitario.value = '';

        if (CONFIG.autoFocus) {
            elementos.produto.focus();
        }

        mostrarNotificacao('Item adicionado!', 'success');
    }

    function alterarQuantidade(id, delta) {
        const index = lista.findIndex(item => item.id === id);
        if (index === -1) return;

        salvarHistorico();
        lista[index].qtd = Math.max(1, lista[index].qtd + delta);
        salvar();
        aplicarFiltro();
    }

    function atualizarPreco(id, valor) {
        const index = lista.findIndex(item => item.id === id);
        if (index === -1) return;

        salvarHistorico();
        const valorLimpo = valor.replace(',', '.');
        lista[index].preco = parseFloat(valorLimpo) || 0;
        salvar();
        aplicarFiltro();
    }

    function marcarComoComprado(id) {
        const index = lista.findIndex(item => item.id === id);
        if (index === -1) return;

        salvarHistorico();
        lista[index].comprado = !lista[index].comprado;
        salvar();
        aplicarFiltro();

        const mensagem = lista[index].comprado ? 'Item marcado como comprado!' : 'Item desmarcado';
        mostrarNotificacao(mensagem, 'info');
    }

    function removerItem(id) {
        salvarHistorico();
        const index = lista.findIndex(item => item.id === id);
        const itemRemovido = lista[index];
        
        lista = lista.filter(item => item.id !== id);
        salvar();
        aplicarFiltro();
        
        mostrarNotificacao(`"${itemRemovido.nome}" removido`, 'warning');
    }

    function limparLista() {
        if (lista.length === 0) return;
        
        if (confirm('Tem certeza que deseja limpar toda a lista?')) {
            salvarHistorico();
            lista = [];
            salvar();
            aplicarFiltro();
            mostrarNotificacao('Lista limpa', 'info');
        }
    }

    // UI Functions
    function render() {
        const container = elementos.lista;
        container.innerHTML = '';

        const listaFiltrada = obterListaFiltrada();

        if (listaFiltrada.length === 0) {
            let mensagem = '';
            
            if (filtroAtual === "todos") {
                mensagem = `
                    <div class="form-card" style="text-align: center; padding: 40px 20px;">
                        <div style="font-size: 3rem; margin-bottom: 20px; color: var(--muted);">
                            🛒
                        </div>
                        <h3 style="color: var(--muted); margin-bottom: 10px;">Sua lista está vazia</h3>
                        <p style="color: var(--muted);">Adicione itens usando o formulário acima</p>
                    </div>
                `;
            } else if (filtroAtual === "pendentes") {
                mensagem = `
                    <div class="form-card" style="text-align: center; padding: 40px 20px;">
                        <div style="font-size: 3rem; margin-bottom: 20px; color: var(--muted);">
                            ✅
                        </div>
                        <h3 style="color: var(--muted); margin-bottom: 10px;">Tudo comprado!</h3>
                        <p style="color: var(--muted);">Todos os itens foram marcados como comprados</p>
                    </div>
                `;
            } else if (filtroAtual === "comprados") {
                mensagem = `
                    <div class="form-card" style="text-align: center; padding: 40px 20px;">
                        <div style="font-size: 3rem; margin-bottom: 20px; color: var(--muted);">
                            📝
                        </div>
                        <h3 style="color: var(--muted); margin-bottom: 10px;">Nenhum item comprado ainda</h3>
                        <p style="color: var(--muted);">Marque itens como comprados usando a caixa de seleção</p>
                    </div>
                `;
            }
            
            container.innerHTML = mensagem;
            return;
        }

        listaFiltrada.forEach(item => {
            const subtotal = item.qtd * item.preco;
            const precoFormatado = item.preco > 0 ? item.preco.toFixed(2).replace('.', ',') : '';
            const dataFormatada = new Date(item.dataCriacao).toLocaleDateString('pt-BR');

            const categoriaMap = {
                'hortifruti': '🥦 Hortifruti',
                'mercearia': '🍚 Mercearia',
                'acougue': '🥩 Açougue',
                'laticinios': '🥛 Laticínios',
                'limpeza': '🧼 Limpeza',
                'outros': '📦 Outros',
                '': '📦 Outros'
            };

            const itemHTML = `
                <div class="item ${item.comprado ? 'comprado' : ''} ${CONFIG.animacoes ? 'fade-in' : ''}" data-id="${item.id}">
                    <div class="item-header">
                        <div class="item-title">${item.nome}</div>
                        ${item.categoria && CONFIG.mostrarCategorias ? `
                            <span class="item-category">${categoriaMap[item.categoria] || item.categoria}</span>
                        ` : ''}
                    </div>

                    <div class="item-controls">
                        <div class="quantity-controls">
                            <button onclick="app.alterarQuantidade(${item.id}, -1)"
                                    ${item.comprado ? 'disabled' : ''}
                                    class="qty-btn">
                                <i class="fas fa-minus"></i>
                            </button>
                            <div class="quantity-display">${item.qtd}</div>
                            <button onclick="app.alterarQuantidade(${item.id}, 1)"
                                    ${item.comprado ? 'disabled' : ''}
                                    class="qty-btn">
                                <i class="fas fa-plus"></i>
                            </button>
                        </div>

                        <div class="price-section">
                            <span class="price-label">Preço:</span>
                            <input type="text" 
                                   class="price-input" 
                                   value="${precoFormatado}"
                                   oninput="app.atualizarPreco(${item.id}, this.value)"
                                   placeholder="0,00"
                                   ${item.comprado ? 'disabled' : ''}>
                        </div>

                        <div class="subtotal">
                            R$ ${formatarMoeda(subtotal)}
                        </div>
                    </div>

                    <div class="item-footer">
                        <div class="checkbox-area">
                            <input type="checkbox" 
                                   id="check-${item.id}" 
                                   onchange="app.marcarComoComprado(${item.id})"
                                   ${item.comprado ? 'checked' : ''}
                                   class="check-input">
                            <label for="check-${item.id}" class="check-label">
                                ${item.comprado ? 'Comprado' : 'Marcar como comprado'}
                            </label>
                        </div>
                        
                        <div class="item-actions">
                            <span class="item-date">${dataFormatada}</span>
                            <button onclick="app.removerItem(${item.id})"
                                    class="remove-btn"
                                    title="Remover item">
                                <i class="fas fa-trash"></i>
                            </button>
                        </div>
                    </div>
                </div>
            `;

            container.insertAdjacentHTML('beforeend', itemHTML);
        });
    }

    function atualizarEstatisticas() {
        const listaFiltrada = obterListaFiltrada();
        const compradosTotal = lista.filter(item => item.comprado).length;
        const pendentesTotal = lista.length - compradosTotal;
        const compradosFiltrados = listaFiltrada.filter(item => item.comprado).length;
        const pendentesFiltrados = listaFiltrada.length - compradosFiltrados;
        
        // Calcular total apenas dos itens filtrados
        const total = listaFiltrada.reduce((soma, item) => soma + (item.qtd * item.preco), 0);

        // Atualizar contador com informação do filtro
        let filtroTexto = '';
        if (filtroAtual === "pendentes") {
            filtroTexto = ' (pendentes)';
        } else if (filtroAtual === "comprados") {
            filtroTexto = ' (comprados)';
        }
        
        elementos.contadorItens.textContent = `${listaFiltrada.length} itens${filtroTexto}`;
        
        // Mostrar resumo baseado no filtro atual
        if (filtroAtual === "todos") {
            elementos.resumoItens.textContent = `${pendentesTotal} pendentes • ${compradosTotal} comprados`;
        } else if (filtroAtual === "pendentes") {
            elementos.resumoItens.textContent = `${pendentesFiltrados} itens pendentes`;
        } else if (filtroAtual === "comprados") {
            elementos.resumoItens.textContent = `${compradosFiltrados} itens comprados`;
        }
        
        elementos.totalGeral.textContent = `R$ ${formatarMoeda(total)}`;
    }

    // Utilitários
    function formatarMoeda(valor) {
        return valor.toLocaleString('pt-BR', {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2
        });
    }

    function mostrarNotificacao(mensagem, tipo = 'info') {
        const container = document.getElementById('toast-container');
        const toast = document.createElement('div');
        toast.className = `toast toast-${tipo}`;
        toast.textContent = mensagem;
        
        // Adicionar estilos ao toast se não existirem
        if (!document.getElementById('toast-styles')) {
            const style = document.createElement('style');
            style.id = 'toast-styles';
            style.textContent = `
                .toast {
                    padding: 12px 20px;
                    border-radius: 8px;
                    color: white;
                    box-shadow: 0 4px 12px rgba(0,0,0,0.15);
                    margin-bottom: 10px;
                    animation: slideIn 0.3s ease;
                    max-width: 300px;
                }
                
                .toast-success {
                    background: #4CAF50;
                }
                
                .toast-error {
                    background: #ff5252;
                }
                
                .toast-info {
                    background: #2196F3;
                }
                
                .toast-warning {
                    background: #FF9800;
                }
                
                @keyframes slideIn {
                    from {
                        transform: translateX(100%);
                        opacity: 0;
                    }
                    to {
                        transform: translateX(0);
                        opacity: 1;
                    }
                }
                
                #toast-container {
                    position: fixed;
                    top: 20px;
                    right: 20px;
                    z-index: 2000;
                }
            `;
            document.head.appendChild(style);
        }
        
        container.appendChild(toast);
        
        setTimeout(() => {
            toast.style.animation = 'slideOut 0.3s ease';
            setTimeout(() => toast.remove(), 300);
        }, 3000);
    }

    function adicionarExemplo() {
        const exemplo = [
            {
                id: Date.now(),
                nome: "Arroz 5kg",
                qtd: 1,
                categoria: "mercearia",
                preco: 27.50,
                comprado: false,
                dataCriacao: new Date().toISOString()
            },
            {
                id: Date.now() + 1,
                nome: "Feijão",
                qtd: 1,
                categoria: "mercearia",
                preco: 8.50,
                comprado: false,
                dataCriacao: new Date().toISOString()
            },
            {
                id: Date.now() + 2,
                nome: "Café",
                qtd: 1,
                categoria: "mercearia",
                preco: 18.90,
                comprado: true,
                dataCriacao: new Date().toISOString()
            }
        ];
        
        lista = exemplo;
        salvar();
        aplicarFiltro();
    }

    // Importação/Exportação
    function abrirImportModal() {
        elementos.importBackdrop.style.display = 'block';
        elementos.importModal.style.display = 'block';
        elementos.jsonInput.value = '';
        elementos.fileInfo.textContent = 'Nenhum arquivo selecionado';
        arquivoSelecionado = null;
    }

    function fecharImportModal() {
        elementos.importBackdrop.style.display = 'none';
        elementos.importModal.style.display = 'none';
    }

    function exportarLista() {
        const data = {
            lista: lista,
            metadata: {
                exportadoEm: new Date().toISOString(),
                totalItens: lista.length,
                totalValor: lista.reduce((s, i) => s + (i.qtd * i.preco), 0),
                versaoApp: '1.0'
            }
        };

        const dataStr = JSON.stringify(data, null, 2);
        const blob = new Blob([dataStr], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `lista-compras-${new Date().toISOString().slice(0, 10)}.json`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);

        mostrarNotificacao('Lista exportada com sucesso!', 'success');
    }

    async function copiarParaClipboard() {
        const data = {
            lista: lista,
            metadata: {
                exportadoEm: new Date().toISOString(),
                totalItens: lista.length,
                totalValor: lista.reduce((s, i) => s + (i.qtd * i.preco), 0)
            }
        };
        
        const dataStr = JSON.stringify(data, null, 2);
        
        try {
            await navigator.clipboard.writeText(dataStr);
            mostrarNotificacao('Lista copiada para a área de transferência!', 'success');
        } catch (err) {
            // Fallback para navegadores mais antigos
            const textArea = document.createElement('textarea');
            textArea.value = dataStr;
            document.body.appendChild(textArea);
            textArea.select();
            document.execCommand('copy');
            document.body.removeChild(textArea);
            mostrarNotificacao('Lista copiada para a área de transferência!', 'success');
        }
    }

    function importarDoArquivo(event) {
        const file = event.target.files[0];
        if (!file) return;
        
        // Mostrar informações do arquivo
        elementos.fileInfo.innerHTML = `
            <strong>📄 ${file.name}</strong><br>
            <small>Tamanho: ${(file.size / 1024).toFixed(1)} KB</small><br><br>
            <button onclick="app.processarImportacao()" class="btn btn-primary" style="padding: 8px 16px;">
                ✅ Importar este arquivo
            </button>
        `;
        
        arquivoSelecionado = file;
    }

    function importarDoTexto() {
        const jsonText = elementos.jsonInput.value.trim();
        
        if (!jsonText) {
            mostrarNotificacao('Por favor, cole o conteúdo JSON', 'error');
            return;
        }
        
        try {
            const data = JSON.parse(jsonText);
            processarDadosImportados(data);
        } catch (err) {
            console.error('Erro ao analisar JSON:', err);
            mostrarNotificacao('Formato JSON inválido', 'error');
        }
    }

    function processarImportacao() {
        if (!arquivoSelecionado) {
            mostrarNotificacao('Nenhum arquivo selecionado', 'error');
            return;
        }
        
        const reader = new FileReader();
        
        reader.onload = function(e) {
            try {
                const data = JSON.parse(e.target.result);
                processarDadosImportados(data);
            } catch (err) {
                console.error('Erro ao analisar arquivo:', err);
                mostrarNotificacao('Formato de arquivo inválido', 'error');
            }
        };
        
        reader.onerror = function() {
            mostrarNotificacao('Erro ao ler o arquivo', 'error');
        };
        
        reader.readAsText(arquivoSelecionado);
    }

    function processarDadosImportados(data) {
        if (!data.lista || !Array.isArray(data.lista)) {
            mostrarNotificacao('Formato de arquivo inválido. A lista não foi encontrada.', 'error');
            return;
        }
        
        // Validar itens
        const itensValidos = data.lista.every(item => 
            item.nome && 
            typeof item.qtd === 'number' && 
            typeof item.preco === 'number'
        );
        
        if (!itensValidos) {
            mostrarNotificacao('Arquivo contém itens com formato inválido.', 'error');
            return;
        }
        
        // Perguntar ao usuário
        const opcao = confirm(
            `Encontrados ${data.lista.length} itens.\n\n` +
            'OK: Adicionar à lista atual\n' +
            'Cancelar: Substituir lista atual'
        );
        
        salvarHistorico();
        
        if (opcao) {
            // Adicionar à lista existente
            lista = [...lista, ...data.lista];
            mostrarNotificacao(`${data.lista.length} itens adicionados!`, 'success');
        } else {
            // Substituir a lista
            lista = data.lista;
            mostrarNotificacao('Lista substituída com sucesso!', 'success');
        }
        
        salvar();
        aplicarFiltro();
        fecharImportModal();
    }

    // API Pública
    return {
        init,
        adicionarItem,
        alterarQuantidade,
        atualizarPreco,
        marcarComoComprado,
        removerItem,
        limparLista,
        exportarLista,
        copiarParaClipboard,
        abrirImportModal,
        fecharImportModal,
        importarDoArquivo,
        importarDoTexto,
        processarImportacao,
        aplicarFiltro,
        desfazer
    };
})();

// Inicializar aplicação quando o DOM estiver pronto
document.addEventListener('DOMContentLoaded', app.init);
