// public/js/criar-prova.js

document.addEventListener('DOMContentLoaded', () => {
    const form = document.getElementById('create-exam-form');
    const numQuestoesInput = document.getElementById('numQuestoes');
    const gabaritoArea = document.getElementById('gabarito-area');
    const gabaritoGrid = gabaritoArea.querySelector('.gabarito-inputs-grid');
    const questaoCountSpan = document.getElementById('q-count');

    // Função para gerar os campos de input do gabarito
    const generateGabaritoFields = () => {
        const numQuestoes = parseInt(numQuestoesInput.value) || 0;
        gabaritoGrid.innerHTML = ''; // Limpa os campos existentes

        if (numQuestoes > 0 && numQuestoes <= 100) {
            questaoCountSpan.textContent = numQuestoes;

            for (let i = 1; i <= numQuestoes; i++) {
                const gabaritoItem = document.createElement('div');
                gabaritoItem.className = 'gabarito-item';
                
                // Label para a Questão (Q1, Q2, etc.)
                const label = document.createElement('label');
                label.textContent = `Q${i}`;
                label.setAttribute('for', `gabarito_${i}`);
                
                // Campo de Input para a Resposta (A, B, C, D, E)
                const input = document.createElement('input');
                input.type = 'text';
                input.id = `gabarito_${i}`;
                input.name = `gabarito_${i}`;
                input.maxLength = 1; // Permite apenas uma letra
                input.required = true;
                input.placeholder = 'A';
                input.style.textTransform = 'uppercase'; // Garante que o input seja maiúsculo

                gabaritoItem.appendChild(label);
                gabaritoItem.appendChild(input);
                gabaritoGrid.appendChild(gabaritoItem);
            }
        } else {
            questaoCountSpan.textContent = '0';
        }
    };

    // 1. Geração inicial do gabarito ao carregar a página
    generateGabaritoFields();
    
    // 2. Evento para regenerar o gabarito quando o número de questões mudar
    numQuestoesInput.addEventListener('input', generateGabaritoFields);

    // 3. Lógica para transição de etapas (Steps)
    const sections = {
        1: document.getElementById('step-1'),
        2: document.getElementById('step-2')
    };

    const navigateStep = (targetStep) => {
        // Oculta todas as seções
        Object.values(sections).forEach(section => {
            section.style.display = 'none';
            section.classList.remove('active');
        });

        // Mostra a seção de destino
        const targetSection = sections[targetStep];
        if (targetSection) {
            targetSection.style.display = 'block';
            targetSection.classList.add('active');
        }
    };

    // Event Listeners para botões "Próximo" e "Voltar"
    form.addEventListener('click', (e) => {
        if (e.target.classList.contains('btn-next')) {
            // Verifica se a Etapa 1 está válida antes de avançar
            const isStep1Valid = form.checkValidity();

            if (isStep1Valid) {
                // Se for a transição para o gabarito (Etapa 2), garanta que os campos estão prontos
                if (e.target.dataset.nextStep === '2') {
                    // Aqui, verificamos se o número de questões é válido antes de avançar
                    const num = parseInt(numQuestoesInput.value);
                    if (num <= 0 || num > 100 || isNaN(num)) {
                         alert('Por favor, insira um número válido de questões (1 a 100).');
                         return;
                    }
                    generateGabaritoFields(); // Garante que o grid esteja atualizado
                }
                
                const nextStep = e.target.dataset.nextStep;
                if (nextStep) {
                    navigateStep(parseInt(nextStep));
                }
            } else {
                // Se a validação falhar, aciona a validação padrão do navegador
                form.reportValidity();
            }

        } else if (e.target.classList.contains('btn-back')) {
            const prevStep = e.target.dataset.prevStep;
            if (prevStep) {
                navigateStep(parseInt(prevStep));
            }
        }
    });
    
    // Inicializa a navegação na Etapa 1
    navigateStep(1); 
});