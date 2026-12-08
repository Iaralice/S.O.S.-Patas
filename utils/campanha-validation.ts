export interface ResultadoValidacaoCampanha {
  valida: boolean;
  erro?: string;
  progressoPercentual?: number;
  metaAtingida?: boolean;
  expirada?: boolean;
}

/**
 * Converte uma string no formato DD/MM/AAAA para Date (ao meio-dia local).
 * Retorna null caso o formato ou a data do calendário seja inválida (ex: 31/02/2026).
 */
export function parseDataBR(dataStr: string): Date | null {
  const limpo = dataStr.trim();
  if (!/^\d{2}\/\d{2}\/\d{4}$/.test(limpo)) {
    return null;
  }

  const [diaStr, mesStr, anoStr] = limpo.split('/');
  const dia = Number(diaStr);
  const mes = Number(mesStr);
  const ano = Number(anoStr);

  if (mes < 1 || mes > 12 || dia < 1 || dia > 31) {
    return null;
  }

  const data = new Date(ano, mes - 1, dia, 12, 0, 0, 0);
  if (
    data.getFullYear() !== ano ||
    data.getMonth() !== mes - 1 ||
    data.getDate() !== dia
  ) {
    return null;
  }

  return data;
}

/**
 * Calcula o percentual de progresso da meta da campanha (limitado entre 0 e 100%).
 */
export function calcularProgressoCampanha(
  arrecadado: number,
  meta: number
): number {
  if (meta <= 0 || arrecadado <= 0) return 0;
  const percentual = (arrecadado / meta) * 100;
  return Math.min(Math.round(percentual * 100) / 100, 100);
}

/**
 * Valida datas (início/fim no formato DD/MM/AAAA) e metas financeiras/itens
 * de uma campanha de ONG antes de publicar ou exibir no app.
 */
export function validarCampanhaONG(params: {
  dataInicio: string;
  dataFim: string;
  meta: number;
  arrecadado?: number;
  dataReferencia?: Date;
}): ResultadoValidacaoCampanha {
  const {
    dataInicio,
    dataFim,
    meta,
    arrecadado = 0,
    dataReferencia = new Date(),
  } = params;

  const inicio = parseDataBR(dataInicio);
  if (!inicio) {
    return {
      valida: false,
      erro: 'Data de início inválida. Use o formato DD/MM/AAAA.',
    };
  }

  const fim = parseDataBR(dataFim);
  if (!fim) {
    return {
      valida: false,
      erro: 'Data de término inválida. Use o formato DD/MM/AAAA.',
    };
  }

  if (fim.getTime() < inicio.getTime()) {
    return {
      valida: false,
      erro: 'A data de término não pode ser anterior à data de início.',
    };
  }

  if (typeof meta !== 'number' || Number.isNaN(meta) || meta <= 0) {
    return {
      valida: false,
      erro: 'A meta da campanha deve ser maior que zero.',
    };
  }

  if (typeof arrecadado !== 'number' || Number.isNaN(arrecadado) || arrecadado < 0) {
    return {
      valida: false,
      erro: 'O valor arrecadado não pode ser negativo.',
    };
  }

  const refDia = new Date(
    dataReferencia.getFullYear(),
    dataReferencia.getMonth(),
    dataReferencia.getDate(),
    12,
    0,
    0,
    0
  );

  return {
    valida: true,
    progressoPercentual: calcularProgressoCampanha(arrecadado, meta),
    metaAtingida: arrecadado >= meta,
    expirada: fim.getTime() < refDia.getTime(),
  };
}
