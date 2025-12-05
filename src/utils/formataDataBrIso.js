function formatarDataHoraBRparaISO(dataBR) {
    
    if (dataBR) {
        
        const [dataParte, horaParte] = dataBR.split(' ');
        const [dia, mes, ano] = dataParte.split('/');

        const dataFormatada = `${ano}-${mes.padStart(2, '0')}-${dia.padStart(2, '0')} ${horaParte}`;
        return dataFormatada;
        
    } else {
        return null;
    }
}

module.exports = {
    formatarDataHoraBRparaISO
};