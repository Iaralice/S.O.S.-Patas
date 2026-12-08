import {
  calcularProgressoCampanha,
  parseDataBR,
  validarCampanhaONG,
} from '../utils/campanha-validation';

describe('Validação de Datas e Metas de Campanhas das ONGs', () => {
  describe('parseDataBR', () => {
    it('converte corretamente uma data válida DD/MM/AAAA', () => {
      const data = parseDataBR('15/12/2026');
      expect(data).not.toBeNull();
      expect(data?.getDate()).toBe(15);
      expect(data?.getMonth()).toBe(11); // Dezembro = 11
      expect(data?.getFullYear()).toBe(2026);
    });

    it('rejeita datas inexistentes no calendário como 31/02/2026', () => {
      expect(parseDataBR('31/02/2026')).toBeNull();
      expect(parseDataBR('2026-12-15')).toBeNull();
      expect(parseDataBR('')).toBeNull();
    });
  });

  describe('validarCampanhaONG - Datas', () => {
    it('rejeita quando a data de término é anterior à data de início', () => {
      const resultado = validarCampanhaONG({
        dataInicio: '20/12/2026',
        dataFim: '10/12/2026',
        meta: 1000,
      });

      expect(resultado.valida).toBe(false);
      expect(resultado.erro).toBe(
        'A data de término não pode ser anterior à data de início.'
      );
    });

    it('rejeita data de início ou término em formato inválido', () => {
      const resInicio = validarCampanhaONG({
        dataInicio: '2026/12/01',
        dataFim: '20/12/2026',
        meta: 500,
      });
      expect(resInicio.valida).toBe(false);

      const resFim = validarCampanhaONG({
        dataInicio: '01/12/2026',
        dataFim: '30/02/2026',
        meta: 500,
      });
      expect(resFim.valida).toBe(false);
    });

    it('marca campanha como expirada quando a data final é anterior à data atual', () => {
      const resultado = validarCampanhaONG({
        dataInicio: '01/11/2026',
        dataFim: '30/11/2026',
        meta: 2000,
        arrecadado: 1500,
        dataReferencia: new Date(2026, 11, 8), // 08/12/2026
      });

      expect(resultado.valida).toBe(true);
      expect(resultado.expirada).toBe(true);
      expect(resultado.progressoPercentual).toBe(75);
      expect(resultado.metaAtingida).toBe(false);
    });
  });

  describe('validarCampanhaONG - Metas', () => {
    it('rejeita meta menor ou igual a zero', () => {
      expect(
        validarCampanhaONG({
          dataInicio: '01/12/2026',
          dataFim: '31/12/2026',
          meta: 0,
        })
      ).toEqual({
        valida: false,
        erro: 'A meta da campanha deve ser maior que zero.',
      });

      expect(
        validarCampanhaONG({
          dataInicio: '01/12/2026',
          dataFim: '31/12/2026',
          meta: -150,
        }).valida
      ).toBe(false);
    });

    it('rejeita valor arrecadado negativo', () => {
      const resultado = validarCampanhaONG({
        dataInicio: '01/12/2026',
        dataFim: '31/12/2026',
        meta: 1000,
        arrecadado: -10,
      });

      expect(resultado.valida).toBe(false);
      expect(resultado.erro).toBe('O valor arrecadado não pode ser negativo.');
    });

    it('calcula progresso corretamente e limita a 100% quando ultrapassa a meta', () => {
      expect(calcularProgressoCampanha(250, 1000)).toBe(25);
      expect(calcularProgressoCampanha(1500, 1000)).toBe(100);

      const resultado = validarCampanhaONG({
        dataInicio: '01/12/2026',
        dataFim: '31/12/2026',
        meta: 1000,
        arrecadado: 1250,
        dataReferencia: new Date(2026, 11, 8),
      });

      expect(resultado.valida).toBe(true);
      expect(resultado.progressoPercentual).toBe(100);
      expect(resultado.metaAtingida).toBe(true);
      expect(resultado.expirada).toBe(false);
    });
  });
});
