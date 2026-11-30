import MaterialCommunityIcons from "@expo/vector-icons/MaterialCommunityIcons";
import { useRouter } from "expo-router";
import {
  onAuthStateChanged,
  signOut,
  updateProfile,
  User,
} from "firebase/auth";
import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  Timestamp,
  updateDoc,
  where,
} from "firebase/firestore";
import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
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
import { auth, db } from "../../firebaseConfig";
import Header from "../components/Header";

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

interface UserProfile {
  nome: string;
  email: string;
  telefone: string;
  dataNascimento: string;
  endereco: string;
  bairro: string;
  cidade: string;
}

const EMPTY_PROFILE: UserProfile = {
  nome: "",
  email: "",
  telefone: "",
  dataNascimento: "",
  endereco: "",
  bairro: "",
  cidade: "",
};

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function formatarTelefone(texto: string): string {
  const digits = texto.replace(/\D/g, "").slice(0, 11);
  if (digits.length <= 2) return digits;
  if (digits.length <= 6) {
    return `(${digits.slice(0, 2)}) ${digits.slice(2)}`;
  }
  if (digits.length <= 10) {
    return `(${digits.slice(0, 2)}) ${digits.slice(2, 6)}-${digits.slice(6)}`;
  }
  return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7)}`;
}

function formatarDataNascimentoInput(texto: string): string {
  const digits = texto.replace(/\D/g, "").slice(0, 8);
  if (digits.length <= 2) return digits;
  if (digits.length <= 4) {
    return `${digits.slice(0, 2)}/${digits.slice(2)}`;
  }
  return `${digits.slice(0, 2)}/${digits.slice(2, 4)}/${digits.slice(4)}`;
}

function timestampParaTextoData(valor: unknown): string {
  if (!valor) return "";
  let data: Date | null = null;

  if (valor instanceof Timestamp) {
    data = valor.toDate();
  } else if (typeof (valor as any)?.toDate === "function") {
    data = (valor as any).toDate();
  } else if (typeof valor === "string") {
    return valor;
  }

  if (!data || Number.isNaN(data.getTime())) return "";

  const dia = String(data.getDate()).padStart(2, "0");
  const mes = String(data.getMonth() + 1).padStart(2, "0");
  const ano = data.getFullYear();
  return `${dia}/${mes}/${ano}`;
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

  const data = new Date(ano, mes - 1, dia, 12, 0, 0);
  if (
    data.getFullYear() !== ano ||
    data.getMonth() !== mes - 1 ||
    data.getDate() !== dia
  ) {
    return null;
  }

  if (data > new Date()) return null;
  return data;
}

export default function Conta() {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const isDesktop = width > 768;

  const [authUser, setAuthUser] = useState<User | null>(
    auth?.currentUser ?? null,
  );
  const [userDocId, setUserDocId] = useState<string | null>(null);
  const [perfil, setPerfil] = useState<UserProfile>(EMPTY_PROFILE);
  const [rascunho, setRascunho] = useState<UserProfile>(EMPTY_PROFILE);

  const [carregando, setCarregando] = useState(true);
  const [salvando, setSalvando] = useState(false);
  const [editando, setEditando] = useState(false);
  const [erroCarregamento, setErroCarregamento] = useState("");
  const [erro, setErro] = useState("");
  const [mensagemSucesso, setMensagemSucesso] = useState("");
  const [logoutModalVisible, setLogoutModalVisible] = useState(false);
  const [saindo, setSaindo] = useState(false);

  // Acompanha o usuário autenticado no Firebase Auth
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      setAuthUser(user);
    });
    return () => unsubscribe();
  }, []);

  // Localiza e escuta em tempo real o documento do usuário no Firestore
  useEffect(() => {
    let unsubscribeDoc: (() => void) | undefined;
    let ativo = true;

    const carregarUsuario = async () => {
      if (!authUser) {
        setCarregando(false);
        setErroCarregamento("Nenhum usuário autenticado no momento.");
        return;
      }

      setCarregando(true);
      setErroCarregamento("");

      try {
        const { collectionName, fields } = FIRESTORE_CONFIG;
        let docIdEncontrado: string | null = null;

        // 1. Tenta primeiro buscar pelo UID do Firebase Auth como ID do documento
        const docPorUidRef = doc(db, collectionName, authUser.uid);
        const snapPorUid = await getDoc(docPorUidRef);

        if (snapPorUid.exists()) {
          docIdEncontrado = snapPorUid.id;
        } else if (authUser.email) {
          // 2. Fallback: busca na coleção pelo campo Email (para IDs gerados automaticamente)
          const q = query(
            collection(db, collectionName),
            where(fields.email, "==", authUser.email.trim().toLowerCase()),
            limit(1),
          );
          const querySnap = await getDocs(q);
          if (!querySnap.empty) {
            docIdEncontrado = querySnap.docs[0].id;
          }
        }

        if (!ativo) return;

        if (!docIdEncontrado) {
          // Preenche o básico do Firebase Auth se ainda não existir documento no Firestore
          const fallbackPerfil: UserProfile = {
            ...EMPTY_PROFILE,
            nome: authUser.displayName || "",
            email: authUser.email || "",
          };
          setUserDocId(null);
          setPerfil(fallbackPerfil);
          setRascunho(fallbackPerfil);
          setCarregando(false);
          return;
        }

        setUserDocId(docIdEncontrado);

        // Escuta alterações em tempo real no documento encontrado
        const userRef = doc(db, collectionName, docIdEncontrado);
        unsubscribeDoc = onSnapshot(
          userRef,
          (docSnap) => {
            if (!docSnap.exists()) {
              setCarregando(false);
              return;
            }

            const data = docSnap.data();
            const enderecoRaw = data[fields.endereco] ?? data.Endereco ?? "";
            const telefoneRaw = String(data[fields.telefone] ?? "");

            const perfilCarregado: UserProfile = {
              nome: String(data[fields.nome] ?? authUser.displayName ?? ""),
              email: String(data[fields.email] ?? authUser.email ?? ""),
              telefone: formatarTelefone(telefoneRaw),
              dataNascimento: timestampParaTextoData(
                data[fields.dataNascimento],
              ),
              endereco: String(enderecoRaw).trim(),
              bairro: String(data[fields.bairro] ?? ""),
              cidade: String(data[fields.cidade] ?? ""),
            };

            setPerfil(perfilCarregado);
            setCarregando(false);
          },
          (error) => {
            console.log("Erro ao escutar dados do usuário:", error);
            setErroCarregamento("Não foi possível carregar os dados da conta.");
            setCarregando(false);
          },
        );
      } catch (error) {
        console.log("Erro ao buscar usuário no Firestore:", error);
        if (ativo) {
          setErroCarregamento("Não foi possível carregar os dados da conta.");
          setCarregando(false);
        }
      }
    };

    carregarUsuario();

    return () => {
      ativo = false;
      if (unsubscribeDoc) unsubscribeDoc();
    };
  }, [authUser]);

  const iniciais =
    perfil.nome
      .trim()
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((parte) => parte[0]?.toUpperCase() || "")
      .join("") || "US";

  const iniciarEdicao = () => {
    setRascunho(perfil);
    setErro("");
    setMensagemSucesso("");
    setEditando(true);
  };

  const cancelarEdicao = () => {
    setRascunho(perfil);
    setErro("");
    setEditando(false);
  };

  const salvarAlteracoes = async () => {
    const nomeLimpo = rascunho.nome.trim();
    const emailLimpo = rascunho.email.trim().toLowerCase();
    const telefoneDigitos = rascunho.telefone.replace(/\D/g, "");
    const enderecoLimpo = rascunho.endereco.trim();
    const bairroLimpo = rascunho.bairro.trim();
    const cidadeLimpa = rascunho.cidade.trim();
    const dataNascObj = parseDataNascimento(rascunho.dataNascimento);

    if (
      !nomeLimpo ||
      !emailLimpo ||
      !telefoneDigitos ||
      !enderecoLimpo ||
      !bairroLimpo ||
      !cidadeLimpa ||
      !rascunho.dataNascimento.trim()
    ) {
      setErro("Preencha todos os campos antes de salvar.");
      return;
    }

    if (!EMAIL_REGEX.test(emailLimpo)) {
      setErro("Informe um e-mail válido (ex: nome@dominio.com).");
      return;
    }

    if (telefoneDigitos.length < 10) {
      setErro("Informe um telefone válido com DDD.");
      return;
    }

    if (!dataNascObj) {
      setErro("Informe uma data de nascimento válida (DD/MM/AAAA).");
      return;
    }

    if (!userDocId) {
      setErro(
        "Documento do usuário não encontrado no Firestore para atualização.",
      );
      return;
    }

    try {
      setSalvando(true);
      setErro("");

      const { collectionName, fields } = FIRESTORE_CONFIG;
      const userRef = doc(db, collectionName, userDocId);

      await updateDoc(userRef, {
        [fields.nome]: nomeLimpo,
        [fields.email]: emailLimpo,
        [fields.telefone]: telefoneDigitos,
        [fields.dataNascimento]: Timestamp.fromDate(dataNascObj),
        [fields.endereco]: enderecoLimpo,
        [fields.bairro]: bairroLimpo,
        [fields.cidade]: cidadeLimpa,
      });

      if (authUser && authUser.displayName !== nomeLimpo) {
        await updateProfile(authUser, { displayName: nomeLimpo });
      }

      setPerfil({
        nome: nomeLimpo,
        email: emailLimpo,
        telefone: formatarTelefone(telefoneDigitos),
        dataNascimento: rascunho.dataNascimento.trim(),
        endereco: enderecoLimpo,
        bairro: bairroLimpo,
        cidade: cidadeLimpa,
      });

      setEditando(false);
      setMensagemSucesso("Suas informações foram atualizadas no banco!");
    } catch (error) {
      console.log("Erro ao atualizar usuário no Firestore:", error);
      setErro("Não foi possível salvar as alterações. Tente novamente.");
    } finally {
      setSalvando(false);
    }
  };

  const confirmarLogout = async () => {
    try {
      setSaindo(true);
      await signOut(auth);
    } catch (error) {
      console.log("Erro ao deslogar:", error);
    } finally {
      setSaindo(false);
      setLogoutModalVisible(false);
      router.replace("/login");
    }
  };

  return (
    <View style={styles.container}>
      <Header initialTab="Conta" showSearch={false} />

      {carregando ? (
        <View style={styles.feedbackContainer}>
          <ActivityIndicator size="large" color="#DC2626" />
          <Text style={styles.feedbackText}>Carregando dados da conta...</Text>
        </View>
      ) : erroCarregamento ? (
        <View style={styles.feedbackContainer}>
          <MaterialCommunityIcons
            name="account-alert-outline"
            size={48}
            color="#DC2626"
          />
          <Text style={styles.feedbackErrorTitle}>{erroCarregamento}</Text>
          <Pressable
            style={styles.saveButton}
            onPress={() => router.replace("/login")}
          >
            <Text style={styles.saveButtonText}>Ir para o login</Text>
          </Pressable>
        </View>
      ) : (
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
              {/* Card Principal do Perfil */}
              <View style={[styles.card, isDesktop && styles.cardDesktop]}>
                {/* Cabeçalho com Avatar e Ação de Editar */}
                <View style={styles.profileHeader}>
                  <View style={styles.profileIdentity}>
                    <View style={styles.avatar}>
                      <Text style={styles.avatarText}>{iniciais}</Text>
                    </View>

                    <View style={styles.identityTexts}>
                      <Text style={styles.profileName}>
                        {perfil.nome || "Usuário"}
                      </Text>
                      <Text style={styles.profileEmail}>{perfil.email}</Text>
                    </View>
                  </View>

                  {!editando && (
                    <TouchableOpacity
                      style={styles.editBadgeButton}
                      onPress={iniciarEdicao}
                      activeOpacity={0.75}
                    >
                      <MaterialCommunityIcons
                        name="pencil-outline"
                        size={18}
                        color="#DC2626"
                      />
                      <Text style={styles.editBadgeText}>Editar</Text>
                    </TouchableOpacity>
                  )}
                </View>

                {mensagemSucesso ? (
                  <View style={styles.successBanner}>
                    <MaterialCommunityIcons
                      name="check-circle"
                      size={18}
                      color="#059669"
                    />
                    <Text style={styles.successBannerText}>
                      {mensagemSucesso}
                    </Text>
                  </View>
                ) : null}

                {/* Informações Pessoais */}
                <View style={styles.section}>
                  <Text style={styles.sectionTitle}>Informações Pessoais</Text>

                  <View
                    style={isDesktop ? styles.rowDesktop : styles.columnMobile}
                  >
                    <View
                      style={[styles.fieldGroup, isDesktop && styles.flexField]}
                    >
                      <Text style={styles.label}>Nome completo</Text>
                      {editando ? (
                        <TextInput
                          style={styles.input}
                          value={rascunho.nome}
                          onChangeText={(text) =>
                            setRascunho((prev) => ({ ...prev, nome: text }))
                          }
                          placeholder="Seu nome"
                          placeholderTextColor="#9CA3AF"
                        />
                      ) : (
                        <View style={styles.readOnlyBox}>
                          <Text style={styles.readOnlyText}>
                            {perfil.nome || "Não informado"}
                          </Text>
                        </View>
                      )}
                    </View>

                    <View
                      style={[styles.fieldGroup, isDesktop && styles.flexField]}
                    >
                      <Text style={styles.label}>E-mail</Text>
                      {editando ? (
                        <TextInput
                          style={styles.input}
                          value={rascunho.email}
                          onChangeText={(text) =>
                            setRascunho((prev) => ({ ...prev, email: text }))
                          }
                          placeholder="nome@dominio.com"
                          placeholderTextColor="#9CA3AF"
                          keyboardType="email-address"
                          autoCapitalize="none"
                          autoCorrect={false}
                        />
                      ) : (
                        <View style={styles.readOnlyBox}>
                          <Text style={styles.readOnlyText}>
                            {perfil.email || "Não informado"}
                          </Text>
                        </View>
                      )}
                    </View>
                  </View>

                  <View
                    style={isDesktop ? styles.rowDesktop : styles.columnMobile}
                  >
                    <View
                      style={[styles.fieldGroup, isDesktop && styles.flexField]}
                    >
                      <Text style={styles.label}>Telefone / WhatsApp</Text>
                      {editando ? (
                        <TextInput
                          style={styles.input}
                          value={rascunho.telefone}
                          onChangeText={(text) =>
                            setRascunho((prev) => ({
                              ...prev,
                              telefone: formatarTelefone(text),
                            }))
                          }
                          placeholder="(00) 00000-0000"
                          placeholderTextColor="#9CA3AF"
                          keyboardType="phone-pad"
                          maxLength={15}
                        />
                      ) : (
                        <View style={styles.readOnlyBox}>
                          <Text style={styles.readOnlyText}>
                            {perfil.telefone || "Não informado"}
                          </Text>
                        </View>
                      )}
                    </View>

                    <View
                      style={[styles.fieldGroup, isDesktop && styles.flexField]}
                    >
                      <Text style={styles.label}>Data de nascimento</Text>
                      {editando ? (
                        <TextInput
                          style={styles.input}
                          value={rascunho.dataNascimento}
                          onChangeText={(text) =>
                            setRascunho((prev) => ({
                              ...prev,
                              dataNascimento: formatarDataNascimentoInput(text),
                            }))
                          }
                          placeholder="DD/MM/AAAA"
                          placeholderTextColor="#9CA3AF"
                          keyboardType="numeric"
                          maxLength={10}
                        />
                      ) : (
                        <View style={styles.readOnlyBox}>
                          <Text style={styles.readOnlyText}>
                            {perfil.dataNascimento || "Não informada"}
                          </Text>
                        </View>
                      )}
                    </View>
                  </View>
                </View>

                {/* Endereço */}
                <View style={styles.section}>
                  <Text style={styles.sectionTitle}>Endereço</Text>

                  <View style={styles.fieldGroup}>
                    <Text style={styles.label}>Rua / Endereço</Text>
                    {editando ? (
                      <TextInput
                        style={styles.input}
                        value={rascunho.endereco}
                        onChangeText={(text) =>
                          setRascunho((prev) => ({ ...prev, endereco: text }))
                        }
                        placeholder="Ex: Rua Evangélina"
                        placeholderTextColor="#9CA3AF"
                      />
                    ) : (
                      <View style={styles.readOnlyBox}>
                        <Text style={styles.readOnlyText}>
                          {perfil.endereco || "Não informado"}
                        </Text>
                      </View>
                    )}
                  </View>

                  <View
                    style={isDesktop ? styles.rowDesktop : styles.columnMobile}
                  >
                    <View
                      style={[styles.fieldGroup, isDesktop && styles.flexField]}
                    >
                      <Text style={styles.label}>Bairro</Text>
                      {editando ? (
                        <TextInput
                          style={styles.input}
                          value={rascunho.bairro}
                          onChangeText={(text) =>
                            setRascunho((prev) => ({ ...prev, bairro: text }))
                          }
                          placeholder="Ex: Cohab II"
                          placeholderTextColor="#9CA3AF"
                        />
                      ) : (
                        <View style={styles.readOnlyBox}>
                          <Text style={styles.readOnlyText}>
                            {perfil.bairro || "Não informado"}
                          </Text>
                        </View>
                      )}
                    </View>

                    <View
                      style={[styles.fieldGroup, isDesktop && styles.flexField]}
                    >
                      <Text style={styles.label}>Cidade</Text>
                      {editando ? (
                        <TextInput
                          style={styles.input}
                          value={rascunho.cidade}
                          onChangeText={(text) =>
                            setRascunho((prev) => ({ ...prev, cidade: text }))
                          }
                          placeholder="Ex: Sobral"
                          placeholderTextColor="#9CA3AF"
                        />
                      ) : (
                        <View style={styles.readOnlyBox}>
                          <Text style={styles.readOnlyText}>
                            {perfil.cidade || "Não informada"}
                          </Text>
                        </View>
                      )}
                    </View>
                  </View>
                </View>

                {erro ? <Text style={styles.errorText}>{erro}</Text> : null}

                {/* Botões de Edição */}
                {editando && (
                  <View
                    style={
                      isDesktop
                        ? styles.actionsRowDesktop
                        : styles.actionsColumnMobile
                    }
                  >
                    <Pressable
                      style={({ hovered }: any) => [
                        styles.cancelButton,
                        isDesktop && styles.flexField,
                        hovered && styles.cancelButtonHovered,
                      ]}
                      onPress={cancelarEdicao}
                      disabled={salvando}
                    >
                      <Text style={styles.cancelButtonText}>Cancelar</Text>
                    </Pressable>

                    <Pressable
                      style={({ hovered }: any) => [
                        styles.saveButton,
                        isDesktop && styles.flexField,
                        hovered && styles.saveButtonHovered,
                      ]}
                      onPress={salvarAlteracoes}
                      disabled={salvando}
                    >
                      <Text style={styles.saveButtonText}>
                        {salvando ? "Salvando..." : "Salvar alterações"}
                      </Text>
                    </Pressable>
                  </View>
                )}
              </View>

              {/* Card de Sessão / Deslogar */}
              <View
                style={[
                  styles.card,
                  isDesktop && styles.cardDesktop,
                  styles.logoutCard,
                ]}
              >
                <View style={styles.logoutRow}>
                  <View style={styles.logoutInfo}>
                    <Text style={styles.logoutTitle}>Sessão da conta</Text>
                    <Text style={styles.logoutSubtitle}>
                      Encerre sua sessão neste dispositivo com segurança.
                    </Text>
                  </View>

                  <Pressable
                    style={({ hovered }: any) => [
                      styles.logoutButton,
                      hovered && styles.logoutButtonHovered,
                    ]}
                    onPress={() => setLogoutModalVisible(true)}
                  >
                    <MaterialCommunityIcons
                      name="logout"
                      size={20}
                      color="#DC2626"
                    />
                    <Text style={styles.logoutButtonText}>Sair da conta</Text>
                  </Pressable>
                </View>
              </View>
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      )}

      {/* Modal de Confirmação de Logout */}
      <Modal
        animationType="fade"
        transparent={true}
        visible={logoutModalVisible}
        onRequestClose={() => setLogoutModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={() => setLogoutModalVisible(false)}
          />

          <View
            style={[styles.modalCard, isDesktop && styles.modalCardDesktop]}
          >
            <View style={styles.modalIconWrapper}>
              <MaterialCommunityIcons
                name="logout-variant"
                size={44}
                color="#DC2626"
              />
            </View>

            <Text style={styles.modalTitle}>Deseja sair da sua conta?</Text>
            <Text style={styles.modalMessage}>
              Você precisará fazer login novamente para acessar seu perfil e
              acompanhar suas adoções.
            </Text>

            <View style={styles.modalButtons}>
              <Pressable
                style={({ hovered }: any) => [
                  styles.modalConfirmButton,
                  hovered && styles.saveButtonHovered,
                ]}
                onPress={confirmarLogout}
                disabled={saindo}
              >
                <Text style={styles.modalConfirmText}>
                  {saindo ? "Saindo..." : "Sim, sair"}
                </Text>
              </Pressable>

              <Pressable
                style={({ hovered }: any) => [
                  styles.modalCancelButton,
                  hovered && styles.cancelButtonHovered,
                ]}
                onPress={() => setLogoutModalVisible(false)}
                disabled={saindo}
              >
                <Text style={styles.modalCancelText}>Cancelar</Text>
              </Pressable>
            </View>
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
  feedbackContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: 24,
    gap: 14,
  },
  feedbackText: {
    fontSize: 15,
    color: "#4B5563",
    fontWeight: "500",
  },
  feedbackErrorTitle: {
    fontSize: 17,
    fontWeight: "bold",
    color: "#111827",
    textAlign: "center",
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 40,
  },
  desktopWrapper: {
    width: "100%",
    maxWidth: 900,
    alignSelf: "center",
    gap: 16,
  },
  mobileWrapper: {
    width: "100%",
    gap: 16,
  },
  card: {
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    padding: 20,
    borderWidth: 1,
    borderColor: "#E5E7EB",
  },
  cardDesktop: {
    padding: 32,
  },
  profileHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    flexWrap: "wrap",
    gap: 12,
    paddingBottom: 20,
    marginBottom: 20,
    borderBottomWidth: 2,
    borderBottomColor: "#F3F4F6",
  },
  profileIdentity: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    flex: 1,
    minWidth: 220,
  },
  avatar: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: "#FEE2E2",
    borderWidth: 2,
    borderColor: "#DC2626",
    alignItems: "center",
    justifyContent: "center",
  },
  avatarText: {
    fontSize: 22,
    fontFamily: "Fredoka-Bold",
    fontWeight: "bold",
    color: "#DC2626",
  },
  identityTexts: {
    flex: 1,
  },
  profileName: {
    fontSize: 22,
    fontFamily: "Fredoka-Bold",
    fontWeight: "bold",
    color: "#111827",
  },
  profileEmail: {
    fontSize: 14,
    color: "#6B7280",
    marginTop: 2,
  },
  editBadgeButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 8,
    borderWidth: 1.5,
    borderColor: "#DC2626",
    backgroundColor: "#FEF2F2",
  },
  editBadgeText: {
    fontSize: 14,
    fontWeight: "bold",
    color: "#DC2626",
  },
  successBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: "#ECFDF5",
    borderWidth: 1,
    borderColor: "#A7F3D0",
    borderRadius: 10,
    padding: 12,
    marginBottom: 18,
  },
  successBannerText: {
    fontSize: 14,
    color: "#065F46",
    fontWeight: "600",
    flex: 1,
  },
  section: {
    marginBottom: 8,
  },
  sectionTitle: {
    fontSize: 18,
    fontFamily: "Fredoka",
    fontWeight: "bold",
    color: "#111827",
    marginBottom: 14,
  },
  rowDesktop: {
    flexDirection: "row",
    gap: 12,
  },
  columnMobile: {
    flexDirection: "column",
  },
  fieldGroup: {
    marginBottom: 14,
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
  readOnlyBox: {
    borderWidth: 1,
    borderColor: "#E5E7EB",
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 11,
    backgroundColor: "#F9FAFB",
  },
  readOnlyText: {
    fontSize: 15,
    color: "#111827",
    lineHeight: 21,
  },
  errorText: {
    color: "#DC2626",
    fontSize: 14,
    fontWeight: "600",
    marginBottom: 14,
    textAlign: "center",
  },
  actionsRowDesktop: {
    flexDirection: "row",
    gap: 12,
    marginTop: 6,
  },
  actionsColumnMobile: {
    flexDirection: "column-reverse",
    gap: 10,
    marginTop: 6,
  },
  saveButton: {
    borderRadius: 8,
    backgroundColor: "#DC2626",
    paddingVertical: 13,
    paddingHorizontal: 20,
    alignItems: "center",
  },
  saveButtonHovered: {
    backgroundColor: "#b51d1d",
  },
  saveButtonText: {
    color: "#FFFFFF",
    fontFamily: "Fredoka",
    fontWeight: "bold",
    fontSize: 16,
  },
  cancelButton: {
    borderRadius: 8,
    backgroundColor: "#F3F4F6",
    paddingVertical: 13,
    paddingHorizontal: 20,
    alignItems: "center",
  },
  cancelButtonHovered: {
    backgroundColor: "#E5E7EB",
  },
  cancelButtonText: {
    color: "#374151",
    fontFamily: "Fredoka",
    fontWeight: "bold",
    fontSize: 16,
  },
  logoutCard: {
    borderColor: "#FECACA",
  },
  logoutRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    flexWrap: "wrap",
    gap: 14,
  },
  logoutInfo: {
    flex: 1,
    minWidth: 200,
  },
  logoutTitle: {
    fontSize: 17,
    fontFamily: "Fredoka",
    fontWeight: "bold",
    color: "#111827",
    marginBottom: 2,
  },
  logoutSubtitle: {
    fontSize: 14,
    color: "#6B7280",
  },
  logoutButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    borderWidth: 1.5,
    borderColor: "#DC2626",
    backgroundColor: "#FEF2F2",
    borderRadius: 8,
    paddingVertical: 11,
    paddingHorizontal: 18,
  },
  logoutButtonHovered: {
    backgroundColor: "#FEE2E2",
  },
  logoutButtonText: {
    color: "#DC2626",
    fontFamily: "Fredoka",
    fontWeight: "bold",
    fontSize: 15,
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
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: "#FEF2F2",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 14,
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
    marginBottom: 22,
  },
  modalButtons: {
    width: "100%",
    gap: 10,
  },
  modalConfirmButton: {
    backgroundColor: "#DC2626",
    borderRadius: 8,
    paddingVertical: 12,
    paddingHorizontal: 20,
    width: "100%",
    alignItems: "center",
  },
  modalConfirmText: {
    color: "#FFFFFF",
    fontFamily: "Fredoka",
    fontWeight: "bold",
    fontSize: 16,
  },
  modalCancelButton: {
    backgroundColor: "#F3F4F6",
    borderRadius: 8,
    paddingVertical: 12,
    paddingHorizontal: 20,
    width: "100%",
    alignItems: "center",
  },
  modalCancelText: {
    color: "#374151",
    fontFamily: "Fredoka",
    fontWeight: "bold",
    fontSize: 15,
  },
});
