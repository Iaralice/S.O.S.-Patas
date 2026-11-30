import MaterialCommunityIcons from "@expo/vector-icons/MaterialCommunityIcons";
import { useRouter } from "expo-router";
import { createUserWithEmailAndPassword, updateProfile } from "firebase/auth";
import { doc, setDoc, Timestamp } from "firebase/firestore";
import React, { useState } from "react";
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from "react-native";
import { auth, db } from "../firebaseConfig";
import LoadingScreen from "./components/Loading";

// ============================================================================
// CONFIGURAÇÃO DO FIRESTORE — ESTRUTURA DA COLEÇÃO DE USUÁRIOS
// ============================================================================
const FIRESTORE_CONFIG = {
  collectionName: "Usuarios", // Edite caso o nome exato da coleção seja diferente (ex: 'Usuario')
  fields: {
    nome: "Nome",
    email: "Email",
    telefone: "Telefone",
    dataNascimento: "DataNascimento",
    endereco: "Enderco", // Mantido exatamente como está no documento do Firestore
    bairro: "Bairro",
    cidade: "Cidade",
  },
};

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

interface FormErrors {
  nome?: string;
  email?: string;
  telefone?: string;
  dataNascimento?: string;
  rua?: string;
  bairro?: string;
  cidade?: string;
  password?: string;
  confirmPassword?: string;
  geral?: string;
}

function parseDataNascimento(valor: string): Date | null {
  const limpo = valor.trim();
  if (!/^\d{2}\/\d{2}\/\d{4}$/.test(limpo)) return null;

  const [diaStr, mesStr, anoStr] = limpo.split("/");
  const dia = Number(diaStr);
  const mes = Number(mesStr);
  const ano = Number(anoStr);
  const anoAtual = new Date().getFullYear();

  if (ano < 1900 || ano > anoAtual || mes < 1 || mes > 12) return null;

  const dataObj = new Date(ano, mes - 1, dia, 12, 0, 0);
  const dataValida =
    dataObj.getFullYear() === ano &&
    dataObj.getMonth() === mes - 1 &&
    dataObj.getDate() === dia;

  if (!dataValida || dataObj > new Date()) return null;
  return dataObj;
}

export default function Cadastro() {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const isDesktop = width > 768;

  // Estados do formulário
  const [nome, setNome] = useState("");
  const [email, setEmail] = useState("");
  const [telefone, setTelefone] = useState("");
  const [dataNascimento, setDataNascimento] = useState("");
  const [rua, setRua] = useState("");
  const [bairro, setBairro] = useState("");
  const [cidade, setCidade] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const [mostrarSenha, setMostrarSenha] = useState(false);
  const [mostrarConfirmarSenha, setMostrarConfirmarSenha] = useState(false);
  const [errors, setErrors] = useState<FormErrors>({});
  const [isLoading, setIsLoading] = useState(false);
  const [modalSucessoVisible, setModalSucessoVisible] = useState(false);

  const limparErroCampo = (campo: keyof FormErrors) => {
    setErrors((prev) => {
      if (!prev[campo] && !prev.geral) return prev;
      return { ...prev, [campo]: undefined, geral: undefined };
    });
  };

  // Máscara automática: (00) 00000-0000
  const formatarTelefone = (texto: string) => {
    const digits = texto.replace(/\D/g, "").slice(0, 11);
    if (digits.length <= 2) return digits;
    if (digits.length <= 6) {
      return `(${digits.slice(0, 2)}) ${digits.slice(2)}`;
    }
    if (digits.length <= 10) {
      return `(${digits.slice(0, 2)}) ${digits.slice(2, 6)}-${digits.slice(6)}`;
    }
    return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7)}`;
  };

  // Máscara automática: DD/MM/AAAA
  const formatarDataNascimento = (texto: string) => {
    const digits = texto.replace(/\D/g, "").slice(0, 8);
    if (digits.length <= 2) return digits;
    if (digits.length <= 4) {
      return `${digits.slice(0, 2)}/${digits.slice(2)}`;
    }
    return `${digits.slice(0, 2)}/${digits.slice(2, 4)}/${digits.slice(4)}`;
  };

  const validarDataNascimento = (valor: string): string | undefined => {
    const limpo = valor.trim();
    if (!limpo) return "Informe sua data de nascimento.";
    if (!/^\d{2}\/\d{2}\/\d{4}$/.test(limpo)) {
      return "Use o formato DD/MM/AAAA.";
    }

    const [diaStr, mesStr, anoStr] = limpo.split("/");
    const dia = Number(diaStr);
    const mes = Number(mesStr);
    const ano = Number(anoStr);
    const anoAtual = new Date().getFullYear();

    if (ano < 1900 || ano > anoAtual) {
      return "Informe um ano de nascimento válido.";
    }
    if (mes < 1 || mes > 12) {
      return "Mês inválido.";
    }

    const dataObj = new Date(ano, mes - 1, dia);
    const dataValida =
      dataObj.getFullYear() === ano &&
      dataObj.getMonth() === mes - 1 &&
      dataObj.getDate() === dia;

    if (!dataValida) {
      return "Data de nascimento inválida.";
    }

    const hoje = new Date();
    if (dataObj > hoje) {
      return "A data de nascimento não pode ser futura.";
    }

    return undefined;
  };

  const validarEmailCampo = (valor: string): string | undefined => {
    const limpo = valor.trim();
    if (!limpo) return "Por favor, insira seu e-mail.";
    if (!EMAIL_REGEX.test(limpo)) {
      return "Insira um e-mail válido (ex: nome@dominio.com).";
    }
    return undefined;
  };

  const validarFormulario = (): boolean => {
    const novosErros: FormErrors = {};

    if (!nome.trim() || nome.trim().length < 3) {
      novosErros.nome = "Informe seu nome completo.";
    }

    const erroEmail = validarEmailCampo(email);
    if (erroEmail) {
      novosErros.email = erroEmail;
    }

    const digitosTelefone = telefone.replace(/\D/g, "");
    if (digitosTelefone.length < 10) {
      novosErros.telefone = "Informe um telefone válido com DDD.";
    }

    const erroData = validarDataNascimento(dataNascimento);
    if (erroData) {
      novosErros.dataNascimento = erroData;
    }

    if (!rua.trim()) {
      novosErros.rua = "Informe a rua e o número.";
    }

    if (!bairro.trim()) {
      novosErros.bairro = "Informe o bairro.";
    }

    if (!cidade.trim()) {
      novosErros.cidade = "Informe a cidade.";
    }

    if (!password || password.length < 6) {
      novosErros.password = "A senha deve ter pelo menos 6 caracteres.";
    }

    if (!confirmPassword) {
      novosErros.confirmPassword = "Confirme sua senha.";
    } else if (password !== confirmPassword) {
      novosErros.confirmPassword = "As senhas não coincidem.";
    }

    setErrors(novosErros);
    return Object.keys(novosErros).length === 0;
  };

  const realizarCadastro = async () => {
    if (!validarFormulario()) {
      return;
    }

    const emailNormalizado = email.trim().toLowerCase();
    const nomeLimpo = nome.trim();
    const telefoneDigitos = telefone.replace(/\D/g, "");
    const dataNascObj = parseDataNascimento(dataNascimento);
    const { collectionName, fields } = FIRESTORE_CONFIG;

    try {
      setIsLoading(true);
      const userCredential = await createUserWithEmailAndPassword(
        auth,
        emailNormalizado,
        password,
      );

      await updateProfile(userCredential.user, {
        displayName: nomeLimpo,
      });

      // Grava os dados completos do usuário no Firestore usando o UID como ID do documento
      await setDoc(doc(db, collectionName, userCredential.user.uid), {
        [fields.nome]: nomeLimpo,
        [fields.email]: emailNormalizado,
        [fields.telefone]: telefoneDigitos,
        [fields.dataNascimento]: dataNascObj
          ? Timestamp.fromDate(dataNascObj)
          : null,
        [fields.endereco]: rua.trim(),
        [fields.bairro]: bairro.trim(),
        [fields.cidade]: cidade.trim(),
        isAdmin: false,
      });

      setIsLoading(false);
      setModalSucessoVisible(true);
    } catch (error: any) {
      setIsLoading(false);
      console.log("Erro no cadastro:", error);

      if (error?.code === "auth/email-already-in-use") {
        setErrors((prev) => ({
          ...prev,
          email: "Este e-mail já está cadastrado.",
        }));
      } else if (error?.code === "auth/invalid-email") {
        setErrors((prev) => ({
          ...prev,
          email: "O e-mail informado é inválido.",
        }));
      } else if (error?.code === "auth/weak-password") {
        setErrors((prev) => ({
          ...prev,
          password: "Escolha uma senha mais forte (mínimo 6 caracteres).",
        }));
      } else {
        setErrors((prev) => ({
          ...prev,
          geral: "Não foi possível concluir o cadastro. Tente novamente.",
        }));
      }
    }
  };

  const handleConcluirSucesso = () => {
    setModalSucessoVisible(false);
    router.replace("/");
  };

  return (
    <View style={styles.container}>
      {isLoading && (
        <View style={styles.loadingOverlay}>
          <LoadingScreen />
        </View>
      )}

      <KeyboardAvoidingView
        style={styles.flex}
        behavior={
          Platform.OS === "ios"
            ? "padding"
            : Platform.OS === "android"
              ? "height"
              : undefined
        }
        enabled={Platform.OS !== "web"}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View
            style={isDesktop ? styles.desktopWrapper : styles.mobileWrapper}
          >
            <View
              style={[styles.formCard, isDesktop && styles.formCardDesktop]}
            >
              {/* Cabeçalho */}
              <View style={styles.headerSection}>
                <Pressable
                  style={styles.backLink}
                  onPress={() => router.replace("/")}
                >
                  <MaterialCommunityIcons
                    name="arrow-left"
                    size={20}
                    color="#4B5563"
                  />
                  <Text style={styles.backLinkText}>Voltar para o login</Text>
                </Pressable>

                <Text style={styles.brandTitle}>
                  <Text style={styles.brandHighlight}>SOS</Text> Patas
                </Text>
                <Text style={styles.pageTitle}>Criar nova conta</Text>
                <Text style={styles.subtitle}>
                  Preencha seus dados para adotar, acompanhar candidaturas e
                  ajudar nossos animais.
                </Text>
              </View>

              {/* Seção 1: Dados Pessoais */}
              <View style={styles.section}>
                <Text style={styles.sectionTitle}>Dados Pessoais</Text>

                <View style={styles.fieldGroup}>
                  <Text style={styles.label}>Nome completo</Text>
                  <TextInput
                    style={[styles.input, errors.nome && styles.inputError]}
                    placeholder="Ex: Maria Fernanda Silva"
                    placeholderTextColor="#9CA3AF"
                    value={nome}
                    onChangeText={(text) => {
                      setNome(text);
                      limparErroCampo("nome");
                    }}
                  />
                  {errors.nome ? (
                    <Text style={styles.errorText}>{errors.nome}</Text>
                  ) : null}
                </View>

                <View style={styles.fieldGroup}>
                  <Text style={styles.label}>E-mail</Text>
                  <TextInput
                    style={[
                      styles.input,
                      email !== "" && { textTransform: "lowercase" },
                      errors.email && styles.inputError,
                    ]}
                    placeholder="nome@dominio.com"
                    placeholderTextColor="#9CA3AF"
                    keyboardType="email-address"
                    autoCapitalize="none"
                    autoCorrect={false}
                    autoComplete="email"
                    value={email}
                    onChangeText={(text) => {
                      setEmail(text);
                      limparErroCampo("email");
                    }}
                    onBlur={() => {
                      if (email.trim().length > 0) {
                        const erroEmail = validarEmailCampo(email);
                        if (erroEmail) {
                          setErrors((prev) => ({ ...prev, email: erroEmail }));
                        }
                      }
                    }}
                  />
                  {errors.email ? (
                    <Text style={styles.errorText}>{errors.email}</Text>
                  ) : null}
                </View>

                <View
                  style={isDesktop ? styles.rowDesktop : styles.columnMobile}
                >
                  <View
                    style={[styles.fieldGroup, isDesktop && styles.flexField]}
                  >
                    <Text style={styles.label}>Telefone</Text>
                    <TextInput
                      style={[
                        styles.input,
                        errors.telefone && styles.inputError,
                      ]}
                      placeholder="(00) 00000-0000"
                      placeholderTextColor="#9CA3AF"
                      keyboardType="phone-pad"
                      maxLength={15}
                      value={telefone}
                      onChangeText={(text) => {
                        setTelefone(formatarTelefone(text));
                        limparErroCampo("telefone");
                      }}
                    />
                    {errors.telefone ? (
                      <Text style={styles.errorText}>{errors.telefone}</Text>
                    ) : null}
                  </View>

                  <View
                    style={[styles.fieldGroup, isDesktop && styles.flexField]}
                  >
                    <Text style={styles.label}>Data de nascimento</Text>
                    <TextInput
                      style={[
                        styles.input,
                        errors.dataNascimento && styles.inputError,
                      ]}
                      placeholder="DD/MM/AAAA"
                      placeholderTextColor="#9CA3AF"
                      keyboardType="numeric"
                      maxLength={10}
                      value={dataNascimento}
                      onChangeText={(text) => {
                        setDataNascimento(formatarDataNascimento(text));
                        limparErroCampo("dataNascimento");
                      }}
                    />
                    {errors.dataNascimento ? (
                      <Text style={styles.errorText}>
                        {errors.dataNascimento}
                      </Text>
                    ) : null}
                  </View>
                </View>
              </View>

              {/* Seção 2: Endereço */}
              <View style={styles.section}>
                <Text style={styles.sectionTitle}>Endereço</Text>

                <View style={styles.fieldGroup}>
                  <Text style={styles.label}>Rua</Text>
                  <TextInput
                    style={[styles.input, errors.rua && styles.inputError]}
                    placeholder="Ex: Rua das Flores, 123"
                    placeholderTextColor="#9CA3AF"
                    value={rua}
                    onChangeText={(text) => {
                      setRua(text);
                      limparErroCampo("rua");
                    }}
                  />
                  {errors.rua ? (
                    <Text style={styles.errorText}>{errors.rua}</Text>
                  ) : null}
                </View>

                <View
                  style={isDesktop ? styles.rowDesktop : styles.columnMobile}
                >
                  <View
                    style={[styles.fieldGroup, isDesktop && styles.flexField]}
                  >
                    <Text style={styles.label}>Bairro</Text>
                    <TextInput
                      style={[styles.input, errors.bairro && styles.inputError]}
                      placeholder="Ex: Centro"
                      placeholderTextColor="#9CA3AF"
                      value={bairro}
                      onChangeText={(text) => {
                        setBairro(text);
                        limparErroCampo("bairro");
                      }}
                    />
                    {errors.bairro ? (
                      <Text style={styles.errorText}>{errors.bairro}</Text>
                    ) : null}
                  </View>

                  <View
                    style={[styles.fieldGroup, isDesktop && styles.flexField]}
                  >
                    <Text style={styles.label}>Cidade</Text>
                    <TextInput
                      style={[styles.input, errors.cidade && styles.inputError]}
                      placeholder="Ex: São Paulo"
                      placeholderTextColor="#9CA3AF"
                      value={cidade}
                      onChangeText={(text) => {
                        setCidade(text);
                        limparErroCampo("cidade");
                      }}
                    />
                    {errors.cidade ? (
                      <Text style={styles.errorText}>{errors.cidade}</Text>
                    ) : null}
                  </View>
                </View>
              </View>

              {/* Seção 3: Segurança */}
              <View style={styles.section}>
                <Text style={styles.sectionTitle}>Segurança</Text>

                <View
                  style={isDesktop ? styles.rowDesktop : styles.columnMobile}
                >
                  <View
                    style={[styles.fieldGroup, isDesktop && styles.flexField]}
                  >
                    <Text style={styles.label}>Crie uma senha</Text>
                    <View
                      style={[
                        styles.passwordWrapper,
                        errors.password && styles.inputError,
                      ]}
                    >
                      <TextInput
                        style={styles.passwordInput}
                        placeholder="Mínimo 6 caracteres"
                        placeholderTextColor="#9CA3AF"
                        secureTextEntry={!mostrarSenha}
                        value={password}
                        onChangeText={(text) => {
                          setPassword(text);
                          limparErroCampo("password");
                        }}
                      />
                      <TouchableOpacity
                        onPress={() => setMostrarSenha((prev) => !prev)}
                        accessibilityLabel="Mostrar ou ocultar senha"
                      >
                        <MaterialCommunityIcons
                          name={
                            mostrarSenha ? "eye-off-outline" : "eye-outline"
                          }
                          size={20}
                          color="#6B7280"
                        />
                      </TouchableOpacity>
                    </View>
                    {errors.password ? (
                      <Text style={styles.errorText}>{errors.password}</Text>
                    ) : null}
                  </View>

                  <View
                    style={[styles.fieldGroup, isDesktop && styles.flexField]}
                  >
                    <Text style={styles.label}>Confirmar senha</Text>
                    <View
                      style={[
                        styles.passwordWrapper,
                        errors.confirmPassword && styles.inputError,
                      ]}
                    >
                      <TextInput
                        style={styles.passwordInput}
                        placeholder="Repita sua senha"
                        placeholderTextColor="#9CA3AF"
                        secureTextEntry={!mostrarConfirmarSenha}
                        value={confirmPassword}
                        onChangeText={(text) => {
                          setConfirmPassword(text);
                          limparErroCampo("confirmPassword");
                        }}
                      />
                      <TouchableOpacity
                        onPress={() =>
                          setMostrarConfirmarSenha((prev) => !prev)
                        }
                        accessibilityLabel="Mostrar ou ocultar confirmação de senha"
                      >
                        <MaterialCommunityIcons
                          name={
                            mostrarConfirmarSenha
                              ? "eye-off-outline"
                              : "eye-outline"
                          }
                          size={20}
                          color="#6B7280"
                        />
                      </TouchableOpacity>
                    </View>
                    {errors.confirmPassword ? (
                      <Text style={styles.errorText}>
                        {errors.confirmPassword}
                      </Text>
                    ) : null}
                  </View>
                </View>
              </View>

              {errors.geral ? (
                <Text style={styles.generalErrorText}>{errors.geral}</Text>
              ) : null}

              {/* Botão Principal */}
              <Pressable
                style={({ hovered }: any) => [
                  styles.submitButton,
                  hovered && styles.submitButtonHovered,
                ]}
                onPress={realizarCadastro}
              >
                <Text style={styles.submitButtonText}>Criar Conta</Text>
              </Pressable>

              {/* Link para Login */}
              <View style={styles.loginFooter}>
                <Text style={styles.loginFooterText}>Já possui uma conta?</Text>
                <Pressable onPress={() => router.replace("/")}>
                  <Text style={styles.loginFooterLink}>Entrar aqui</Text>
                </Pressable>
              </View>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>

      {/* Modal de Confirmação */}
      <Modal
        animationType="fade"
        transparent={true}
        visible={modalSucessoVisible}
        onRequestClose={handleConcluirSucesso}
      >
        <View style={styles.modalOverlay}>
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={handleConcluirSucesso}
          />

          <View
            style={[styles.modalCard, isDesktop && styles.modalCardDesktop]}
          >
            <View style={styles.modalIconWrapper}>
              <MaterialCommunityIcons
                name="check-circle"
                size={56}
                color="#10B981"
              />
            </View>

            <Text style={styles.modalTitle}>Conta criada com sucesso!</Text>
            <Text style={styles.modalMessage}>
              Bem-vindo(a),{" "}
              <Text style={styles.modalHighlight}>{nome.trim()}</Text>! Seu
              cadastro no SOS Patas foi concluído.
            </Text>

            <Pressable
              style={({ hovered }: any) => [
                styles.modalButton,
                hovered && styles.submitButtonHovered,
              ]}
              onPress={handleConcluirSucesso}
            >
              <Text style={styles.modalButtonText}>Começar</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F6F7F2",
  },
  flex: {
    flex: 1,
  },
  loadingOverlay: {
    position: "absolute",
    width: "100%",
    height: "100%",
    justifyContent: "center",
    alignItems: "center",
    zIndex: 20,
    backgroundColor: "#F6F7F2",
  },
  scrollContent: {
    padding: 16,
    paddingVertical: 28,
    flexGrow: 1,
    justifyContent: "center",
  },
  desktopWrapper: {
    width: "100%",
    maxWidth: 720,
    alignSelf: "center",
  },
  mobileWrapper: {
    width: "100%",
  },
  formCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    padding: 20,
    borderWidth: 1,
    borderColor: "#E5E7EB",
  },
  formCardDesktop: {
    padding: 32,
  },
  headerSection: {
    marginBottom: 24,
    paddingBottom: 16,
    borderBottomWidth: 2,
    borderBottomColor: "#F3F4F6",
  },
  backLink: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    alignSelf: "flex-start",
    marginBottom: 12,
  },
  backLinkText: {
    fontSize: 14,
    fontWeight: "600",
    color: "#4B5563",
  },
  brandTitle: {
    fontSize: 28,
    fontFamily: "Fredoka-Bold",
    fontWeight: "bold",
    color: "#111827",
    marginBottom: 4,
  },
  brandHighlight: {
    color: "#DC2626",
    letterSpacing: 1,
  },
  pageTitle: {
    fontSize: 22,
    fontFamily: "Fredoka",
    fontWeight: "bold",
    color: "#111827",
    marginBottom: 4,
  },
  subtitle: {
    fontSize: 14,
    color: "#4B5563",
    lineHeight: 20,
  },
  section: {
    marginBottom: 18,
  },
  sectionTitle: {
    fontSize: 17,
    fontFamily: "Fredoka",
    fontWeight: "bold",
    color: "#111827",
    marginBottom: 12,
  },
  rowDesktop: {
    flexDirection: "row",
    gap: 12,
  },
  columnMobile: {
    flexDirection: "column",
  },
  fieldGroup: {
    marginBottom: 12,
  },
  flexField: {
    flex: 1,
  },
  label: {
    fontSize: 14,
    fontWeight: "bold",
    color: "#374151",
    marginBottom: 6,
  },
  input: {
    borderWidth: 1,
    borderColor: "#D1D5DB",
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 15,
    color: "#111827",
    backgroundColor: "#FAFAFA",
  },
  passwordWrapper: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#D1D5DB",
    borderRadius: 8,
    paddingHorizontal: 12,
    backgroundColor: "#FAFAFA",
  },
  passwordInput: {
    flex: 1,
    paddingVertical: 10,
    fontSize: 15,
    color: "#111827",
  },
  inputError: {
    borderColor: "#DC2626",
  },
  errorText: {
    color: "#DC2626",
    fontSize: 13,
    marginTop: 4,
  },
  generalErrorText: {
    color: "#DC2626",
    fontSize: 14,
    fontWeight: "600",
    textAlign: "center",
    marginBottom: 12,
  },
  submitButton: {
    borderRadius: 8,
    backgroundColor: "#DC2626",
    paddingVertical: 14,
    paddingHorizontal: 20,
    alignItems: "center",
    width: "100%",
    marginTop: 4,
  },
  submitButtonHovered: {
    backgroundColor: "#b51d1d",
  },
  submitButtonText: {
    color: "#FFFFFF",
    fontFamily: "Fredoka",
    fontWeight: "bold",
    fontSize: 17,
  },
  loginFooter: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 5,
    marginTop: 16,
  },
  loginFooterText: {
    fontSize: 14,
    fontFamily: "Fredoka-medium",
    color: "#374151",
  },
  loginFooterLink: {
    fontSize: 14,
    fontFamily: "Fredoka-medium",
    fontWeight: "bold",
    color: "#DC2626",
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.5)",
    justifyContent: "center",
    alignItems: "center",
    padding: 20,
  },
  modalCard: {
    width: "100%",
    maxWidth: 360,
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    padding: 24,
    alignItems: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 12,
    elevation: 8,
  },
  modalCardDesktop: {
    maxWidth: 420,
    padding: 32,
  },
  modalIconWrapper: {
    marginBottom: 12,
  },
  modalTitle: {
    fontSize: 20,
    fontFamily: "Fredoka",
    fontWeight: "bold",
    color: "#111827",
    textAlign: "center",
    marginBottom: 8,
  },
  modalMessage: {
    fontSize: 15,
    color: "#4B5563",
    textAlign: "center",
    lineHeight: 22,
    marginBottom: 24,
  },
  modalHighlight: {
    fontWeight: "bold",
    color: "#111827",
  },
  modalButton: {
    backgroundColor: "#DC2626",
    borderRadius: 8,
    paddingVertical: 12,
    paddingHorizontal: 24,
    width: "100%",
    alignItems: "center",
  },
  modalButtonText: {
    color: "#FFFFFF",
    fontFamily: "Fredoka",
    fontWeight: "bold",
    fontSize: 16,
  },
});
