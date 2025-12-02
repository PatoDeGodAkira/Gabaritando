/**
 * Helpers personalizados para o Handlebars.
 * Estes helpers devem ser registrados no app.js para serem utilizáveis nas views.
 */

// Helper para somar dois números. Útil para calcular o índice + 1.
function addHelper(a, b) {
    // Garante que a e b sejam tratados como números antes da soma
    return Number(a) + Number(b);
}

// Helper para comparação de igualdade.
// Útil para lógica condicional como checar o tipo da questão.
function ifEqualsHelper(arg1, arg2, options) {
    return (arg1 == arg2) ? options.fn(this) : options.inverse(this);
}

const helpers = {
    add: addHelper,
    ifEquals: ifEqualsHelper,
};

export default helpers;