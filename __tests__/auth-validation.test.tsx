import React from 'react';
import { Alert, Platform } from 'react-native';
import { fireEvent, render, waitFor, cleanup } from '@testing-library/react-native';
import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  updateProfile,
} from 'firebase/auth';
import { doc, getDoc, setDoc } from 'firebase/firestore';
import Login from '../app/login';
import Cadastro from '../app/cadastro';
import { mockReplace } from '../jest.setup';

afterEach(() => {
  cleanup();
  jest.clearAllMocks();
});

describe('Validação de Login', () => {
  it('exibe erros quando e-mail é inválido e senha está vazia', async () => {
    const { getByPlaceholderText, getByText } = await render(<Login />);

    await fireEvent.changeText(
      getByPlaceholderText('Insira seu email'),
      'usuario-sem-arroba'
    );
    await fireEvent.press(getByText('Entrar'));

    expect(
      getByText('Insira um email válido (ex: nome@dominio.com).')
    ).toBeTruthy();
    expect(getByText('Por favor, insira sua senha.')).toBeTruthy();
    expect(signInWithEmailAndPassword).not.toHaveBeenCalled();
  });

  it('exibe erro quando e-mail está vazio', async () => {
    const { getByPlaceholderText, getByText } = await render(<Login />);

    await fireEvent.changeText(getByPlaceholderText('Insira sua senha'), '123456');
    await fireEvent.press(getByText('Entrar'));

    expect(getByText('Por favor, insira seu email.')).toBeTruthy();
    expect(signInWithEmailAndPassword).not.toHaveBeenCalled();
  });

  it('normaliza o e-mail e autentica com sucesso no Firebase', async () => {
    (signInWithEmailAndPassword as jest.Mock).mockResolvedValueOnce({
      user: { uid: 'user-123' },
    });
    (doc as jest.Mock).mockReturnValueOnce('user-ref');
    (getDoc as jest.Mock).mockResolvedValueOnce({
      exists: () => true,
      data: () => ({ isAdmin: false }),
    });

    const { getByPlaceholderText, getByText } = await render(<Login />);

    await fireEvent.changeText(
      getByPlaceholderText('Insira seu email'),
      '  Maria.Silva@Email.COM  '
    );
    await fireEvent.changeText(getByPlaceholderText('Insira sua senha'), 'senha123');
    await fireEvent.press(getByText('Entrar'));

    await waitFor(() => {
      expect(signInWithEmailAndPassword).toHaveBeenCalledWith(
        expect.anything(),
        'maria.silva@email.com',
        'senha123'
      );
      expect(mockReplace).toHaveBeenCalledWith('/(tabs)');
    });
  });

  it('exibe mensagem de erro quando as credenciais estão incorretas', async () => {
    (signInWithEmailAndPassword as jest.Mock).mockRejectedValueOnce(
      new Error('auth/invalid-credential')
    );
    const alertSpy = jest.spyOn(Alert, 'alert').mockImplementation(() => {});

    const { getByPlaceholderText, getByText, queryByText } = await render(<Login />);

    await fireEvent.changeText(
      getByPlaceholderText('Insira seu email'),
      'maria@email.com'
    );
    await fireEvent.changeText(getByPlaceholderText('Insira sua senha'), 'errada');
    await fireEvent.press(getByText('Entrar'));

    await waitFor(() => {
      if (Platform.OS === 'web') {
        expect(
          queryByText('Email ou senha incorretos. Tente novamente.')
        ).toBeTruthy();
      } else {
        expect(alertSpy).toHaveBeenCalledWith(
          'Erro no Login',
          'Email ou senha incorretos. Tente novamente.'
        );
      }
    });

    alertSpy.mockRestore();
  });
});

describe('Validação de Cadastro', () => {
  it('exige preenchimento válido de e-mail, senha mínima de 6 caracteres e confirmação igual', async () => {
    const { getByPlaceholderText, getByText } = await render(<Cadastro />);

    await fireEvent.changeText(
      getByPlaceholderText('Ex: Maria Fernanda Silva'),
      'Maria Silva'
    );
    await fireEvent.changeText(getByPlaceholderText('nome@dominio.com'), 'invalido');
    await fireEvent.changeText(
      getByPlaceholderText('(00) 00000-0000'),
      '11999998888'
    );
    await fireEvent.changeText(getByPlaceholderText('DD/MM/AAAA'), '10/05/1998');
    await fireEvent.changeText(
      getByPlaceholderText('Ex: Rua das Flores, 123'),
      'Rua A, 10'
    );
    await fireEvent.changeText(getByPlaceholderText('Ex: Centro'), 'Centro');
    await fireEvent.changeText(getByPlaceholderText('Ex: São Paulo'), 'São Paulo');

    await fireEvent.changeText(getByPlaceholderText('Mínimo 6 caracteres'), '123');
    await fireEvent.changeText(getByPlaceholderText('Repita sua senha'), '456');

    await fireEvent.press(getByText('Criar Conta'));

    expect(
      getByText('Insira um e-mail válido (ex: nome@dominio.com).')
    ).toBeTruthy();
    expect(getByText('A senha deve ter pelo menos 6 caracteres.')).toBeTruthy();
    expect(getByText('As senhas não coincidem.')).toBeTruthy();
    expect(createUserWithEmailAndPassword).not.toHaveBeenCalled();
  });

  it('rejeita data de nascimento futura ou inválida', async () => {
    const { getByPlaceholderText, getByText } = await render(<Cadastro />);

    await fireEvent.changeText(getByPlaceholderText('DD/MM/AAAA'), '99/99/2020');
    await fireEvent.press(getByText('Criar Conta'));

    expect(getByText('Mês inválido.')).toBeTruthy();
    expect(createUserWithEmailAndPassword).not.toHaveBeenCalled();
  });

  it('cria usuário no Firebase Auth e salva documento no Firestore com dados válidos', async () => {
    const fakeUser = { uid: 'uid-999' };
    (createUserWithEmailAndPassword as jest.Mock).mockResolvedValueOnce({
      user: fakeUser,
    });
    (updateProfile as jest.Mock).mockResolvedValueOnce(undefined);
    (setDoc as jest.Mock).mockResolvedValueOnce(undefined);

    const { getByPlaceholderText, getByText } = await render(<Cadastro />);

    await fireEvent.changeText(
      getByPlaceholderText('Ex: Maria Fernanda Silva'),
      'Maria Fernanda Silva'
    );
    await fireEvent.changeText(
      getByPlaceholderText('nome@dominio.com'),
      'Maria@Email.com'
    );
    await fireEvent.changeText(
      getByPlaceholderText('(00) 00000-0000'),
      '11999998888'
    );
    await fireEvent.changeText(getByPlaceholderText('DD/MM/AAAA'), '15/08/1995');
    await fireEvent.changeText(
      getByPlaceholderText('Ex: Rua das Flores, 123'),
      'Rua das Flores, 123'
    );
    await fireEvent.changeText(getByPlaceholderText('Ex: Centro'), 'Centro');
    await fireEvent.changeText(getByPlaceholderText('Ex: São Paulo'), 'São Paulo');
    await fireEvent.changeText(getByPlaceholderText('Mínimo 6 caracteres'), 'Senha@123');
    await fireEvent.changeText(getByPlaceholderText('Repita sua senha'), 'Senha@123');

    await fireEvent.press(getByText('Criar Conta'));

    await waitFor(() => {
      expect(createUserWithEmailAndPassword).toHaveBeenCalledWith(
        expect.anything(),
        'maria@email.com',
        'Senha@123'
      );
      expect(updateProfile).toHaveBeenCalledWith(fakeUser, {
        displayName: 'Maria Fernanda Silva',
      });
      expect(setDoc).toHaveBeenCalled();
    });
  });

  it('trata erro auth/email-already-in-use retornado pelo Firebase', async () => {
    (createUserWithEmailAndPassword as jest.Mock).mockRejectedValueOnce({
      code: 'auth/email-already-in-use',
    });

    const { getByPlaceholderText, getByText } = await render(<Cadastro />);

    await fireEvent.changeText(
      getByPlaceholderText('Ex: Maria Fernanda Silva'),
      'Maria Silva'
    );
    await fireEvent.changeText(
      getByPlaceholderText('nome@dominio.com'),
      'jaexiste@email.com'
    );
    await fireEvent.changeText(
      getByPlaceholderText('(00) 00000-0000'),
      '11999998888'
    );
    await fireEvent.changeText(getByPlaceholderText('DD/MM/AAAA'), '15/08/1995');
    await fireEvent.changeText(
      getByPlaceholderText('Ex: Rua das Flores, 123'),
      'Rua A, 10'
    );
    await fireEvent.changeText(getByPlaceholderText('Ex: Centro'), 'Centro');
    await fireEvent.changeText(getByPlaceholderText('Ex: São Paulo'), 'São Paulo');
    await fireEvent.changeText(getByPlaceholderText('Mínimo 6 caracteres'), '123456');
    await fireEvent.changeText(getByPlaceholderText('Repita sua senha'), '123456');

    await fireEvent.press(getByText('Criar Conta'));

    await waitFor(() => {
      expect(getByText('Este e-mail já está cadastrado.')).toBeTruthy();
    });
  });
});