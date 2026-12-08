import React from 'react';
import { cleanup, fireEvent, render, waitFor } from '@testing-library/react-native';
import { useLocalSearchParams } from 'expo-router';
import { addDoc, onSnapshot, collection } from 'firebase/firestore';
import Conta from '../app/(tabs)/conta';
import Report from '../app/(tabs)/report';
import Detail from '../app/detail';
import { mockPush, mockReplace } from '../jest.setup';
import Denuncia from '../app/(tabs)/report';

describe('Restrições de Acesso do Modo Convidado', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  afterEach(() => {
    cleanup();
    jest.clearAllMocks();
  });

  it('bloqueia acesso ao perfil na tela Conta e redireciona para /login', async () => {
    
    const { getByText } = await render(<Conta />);

    await waitFor(() => {
      expect(getByText('Nenhum usuário autenticado no momento.')).toBeTruthy();
    });

    fireEvent.press(getByText('Ir para o login'));
    expect(mockReplace).toHaveBeenCalledWith('/login');
  });

  it('bloqueia candidatura à adoção para convidado e redireciona para /login', async () => {
    (useLocalSearchParams as jest.Mock).mockReturnValue({ id: 'pet-1' });

    (onSnapshot as jest.Mock).mockImplementation((ref: any, cb: any) => {
      if (ref?.__doc?.startsWith('Pets/')) {
        cb({
          exists: () => true,
          id: 'pet-1',
          data: () => ({
            Nome: 'Rex',
            IdadeMeses: 12,
            Imagem: 'img-rex',
            Status: 'Disponível',
            ListaAdocao: 'lista-1',
            Perfil: {
              Saude: 'Vacinado',
              Temperamento: 'Dócil',
              Porte: 'Médio',
            },
          }),
        });
      } else {
        cb({ exists: () => false, data: () => ({}) });
      }
      return jest.fn();
    });

    const { getByText } = await render(<Detail />);

    await waitFor(() => {
      expect(getByText('Nome: Rex')).toBeTruthy();
    });

    fireEvent.press(getByText('Candidatar-se para lista de adoção'));
    expect(mockPush).toHaveBeenCalledWith('/');
  });

  it('permite que convidado acesse a tela de report e envie sem login', async () => {
    (collection as jest.Mock).mockReturnValueOnce('denuncias-ref');
    (addDoc as jest.Mock).mockResolvedValueOnce({ id: 'denuncia-123' });

    const { getByPlaceholderText, getByText } = await render(<Denuncia />);

    await fireEvent.changeText(getByPlaceholderText('00000-000'), '62010-000');
    await fireEvent.changeText(
      getByPlaceholderText('Ex: Rua das Flores, 123'),
      'Rua Central, 50'
    );
    await fireEvent.changeText(getByPlaceholderText('Ex: Centro'), 'Centro');
    await fireEvent.changeText(getByPlaceholderText('Ex: Sobral'), 'Sobral');
    await fireEvent.changeText(getByPlaceholderText('Ex: CE'), 'CE');

    await fireEvent.press(getByText('Cachorro'));
    await fireEvent.changeText(
      getByPlaceholderText(
        'Descreva o que está acontecendo (ex: animal preso sem água ou comida, agressão física, abandono...)'
      ),
      'Cachorro abandonado sem água e comida na calçada.'
    );

    await fireEvent.press(getByText('Registrar Denúncia'));

    await waitFor(() => {
      expect(addDoc).toHaveBeenCalledWith(
        'denuncias-ref',
        expect.objectContaining({
          Cep: '62010-000',
          Rua: 'Rua Central, 50',
          Bairro: 'Centro',
          Cidade: 'Sobral',
          Estado: 'CE',
          Animal: 'Cachorro',
          UsuarioId: 'anonimo',
          UsuarioNome: 'Anônimo',
          Status: 'Pendente',
        })
      );
      expect(getByText('Denúncia registrada!')).toBeTruthy();
    });
  });
});
