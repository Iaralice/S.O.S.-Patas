import MaterialCommunityIcons from "@expo/vector-icons/MaterialCommunityIcons";
import { useLocalSearchParams, useRouter } from "expo-router";
import {
  arrayUnion,
  doc,
  onSnapshot,
  setDoc,
  Timestamp,
  updateDoc,
} from "firebase/firestore";
import React, { useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Image,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from "react-native";
import { auth, db } from "../firebaseConfig";
import ProfileCard from "./components/ProfileCard";

// ============================================================================
// CONFIGURAÇÃO DO FIRESTORE — ESTRUTURA DAS COLEÇÕES "Pets" E "ListaDeAdocao"
// ============================================================================
const FIRESTORE_CONFIG = {
  petsCollection: "Pets",
  petsFields: {
    nome: "Nome",
    idadeMeses: "IdadeMeses",
    imagem: "Imagem",
    status: "Status",
    castrado: "Castrado",
    listaAdocao: "ListaAdocao",
    sinopse: "Sinopse", // opcional
    perfilMap: "Perfil",
    perfilFields: {
      saude: "Saude",
      temperamento: "Temperamento",
      castracao: "Castração",
      porte: "Porte",
    },
  },
  listaAdocaoCollection: "ListaDeAdocao",
  listaAdocaoFields: {
    nomePet: "NomePet",
    candidatos: "Candidatos",
    candidatoFields: {
      id: "Id",
      nome: "Nome",
      dataCandidatura: "DataCandidatura",
      isEntrevistaMarcada: "isEntrevistaMarcada",
    },
  },
};

type StatusCandidato = "Entrevista marcada" | "Em análise";

interface Candidato {
  key: string;
  userId: string;
  nome: string;
  dataFormatada: string;
  timestampMs: number;
  status: StatusCandidato;
  isCurrentUser?: boolean;
}

interface PetDetalhes {
  id: string;
  nome: string;
  idade: string;
  imagem: string;
  status: string;
  castrado?: boolean;
  listaAdocaoId: string;
  sinopse: string;
  perfil: {
    saude: string;
    temperamento: string;
    castracao: string;
    porte: string;
  };
}

const STATUS_PRIORITY: Record<StatusCandidato, number> = {
  "Entrevista marcada": 0,
  "Em análise": 1,
};

function formatarIdadeMeses(idadeMeses: unknown, fallback?: string): string {
  if (typeof idadeMeses === "number" && !Number.isNaN(idadeMeses)) {
    return `${idadeMeses} ${idadeMeses === 1 ? "mês" : "meses"}`;
  }
  return fallback || "Idade não informada";
}

function parseDataCandidatura(valor: any): {
  timestampMs: number;
  dataFormatada: string;
} {
  let dateObj: Date | null = null;

  if (valor && typeof valor.toDate === "function") {
    dateObj = valor.toDate();
  } else if (valor && typeof valor.seconds === "number") {
    dateObj = new Date(valor.seconds * 1000);
  } else if (valor instanceof Date) {
    dateObj = valor;
  } else if (typeof valor === "string" || typeof valor === "number") {
    const parsed = new Date(valor);
    if (!Number.isNaN(parsed.getTime())) {
      dateObj = parsed;
    }
  }

  if (!dateObj || Number.isNaN(dateObj.getTime())) {
    return {
      timestampMs: Number.MAX_SAFE_INTEGER,
      dataFormatada: "Data não informada",
    };
  }

  const dia = String(dateObj.getDate()).padStart(2, "0");
  const mes = String(dateObj.getMonth() + 1).padStart(2, "0");
  const ano = dateObj.getFullYear();
  const hora = String(dateObj.getHours()).padStart(2, "0");
  const min = String(dateObj.getMinutes()).padStart(2, "0");

  return {
    timestampMs: dateObj.getTime(),
    dataFormatada: `${dia}/${mes}/${ano} às ${hora}:${min}`,
  };
}

function mapCandidatoItem(
  key: string,
  raw: Record<string, any>,
  currentUserId?: string,
): Candidato {
  const { candidatoFields } = FIRESTORE_CONFIG.listaAdocaoFields;
  const userId = String(raw?.[candidatoFields.id] ?? key);
  const nome = String(raw?.[candidatoFields.nome] ?? "Candidato");
  const entrevistaMarcada = Boolean(raw?.[candidatoFields.isEntrevistaMarcada]);
  const { timestampMs, dataFormatada } = parseDataCandidatura(
    raw?.[candidatoFields.dataCandidatura],
  );

  return {
    key,
    userId,
    nome,
    dataFormatada,
    timestampMs,
    status: entrevistaMarcada ? "Entrevista marcada" : "Em análise",
    isCurrentUser: Boolean(currentUserId && userId === currentUserId),
  };
}

export default function Detail() {
  const { id, nome, img, statusColor, idade } = useLocalSearchParams<{
    id?: string;
    nome?: string;
    img?: string;
    statusColor?: string;
    idade?: string;
  }>();
  const router = useRouter();
  const { width } = useWindowDimensions();

  const currentUser = auth?.currentUser;
  const currentUserId = currentUser?.uid;

  const statusFallback =
    statusColor === "#10B981"
      ? "Disponível"
      : statusColor === "#F59E0B"
        ? "Em processo de adoção"
        : statusColor === "#EF4444"
          ? "Adotado"
          : "Disponível";

  const [pet, setPet] = useState<PetDetalhes | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [erro, setErro] = useState("");

  const [candidatos, setCandidatos] = useState<Candidato[]>([]);
  const [isLoadingCandidatos, setIsLoadingCandidatos] = useState(false);
  const [isCandidatosArray, setIsCandidatosArray] = useState(false);
  const [isEnviandoCandidatura, setIsEnviandoCandidatura] = useState(false);
  const [erroCandidatura, setErroCandidatura] = useState("");

  const [modalVisible, setModalVisible] = useState(false);
  const [candidatesModalVisible, setCandidatesModalVisible] = useState(false);

  // Define se é Desktop (largura maior que 768px)
  const isDesktop = width > 768;

  // 1. Busca em tempo real os dados do pet na coleção "Pets" usando o id
  useEffect(() => {
    if (!id) {
      setErro("Pet não identificado.");
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    setErro("");

    const petRef = doc(db, FIRESTORE_CONFIG.petsCollection, String(id));
    const unsubscribe = onSnapshot(
      petRef,
      (petSnap) => {
        if (!petSnap.exists()) {
          setErro("Pet não encontrado.");
          setPet(null);
          setIsLoading(false);
          return;
        }

        const data = petSnap.data();
        const { petsFields } = FIRESTORE_CONFIG;
        const perfilData = data[petsFields.perfilMap] || {};
        const castradoBool =
          typeof data[petsFields.castrado] === "boolean"
            ? data[petsFields.castrado]
            : undefined;

        const listaAdocaoRaw = data[petsFields.listaAdocao];
        const listaAdocaoId =
          typeof listaAdocaoRaw === "string" ? listaAdocaoRaw.trim() : "";

        setPet({
          id: petSnap.id,
          nome: data[petsFields.nome] ?? (nome as string) ?? "Sem nome",
          idade: formatarIdadeMeses(
            data[petsFields.idadeMeses],
            idade as string | undefined,
          ),
          imagem: data[petsFields.imagem] ?? (img as string) ?? "",
          status: data[petsFields.status] ?? statusFallback,
          castrado: castradoBool,
          listaAdocaoId,
          sinopse:
            data[petsFields.sinopse] ??
            data.Descricao ??
            "Sem descrição informada para este pet.",
          perfil: {
            saude:
              perfilData[petsFields.perfilFields.saude] ?? "Não informado.",
            temperamento:
              perfilData[petsFields.perfilFields.temperamento] ??
              "Não informado.",
            castracao:
              perfilData[petsFields.perfilFields.castracao] ??
              (castradoBool === true
                ? "Já castrado e pronto para adoção responsável."
                : castradoBool === false
                  ? "Ainda não castrado."
                  : "Não informado."),
            porte:
              perfilData[petsFields.perfilFields.porte] ?? "Não informado.",
          },
        });

        setIsLoading(false);
      },
      (error) => {
        console.log("Erro ao buscar detalhes do pet no Firestore:", error);
        setErro("Não foi possível carregar os detalhes do pet.");
        setIsLoading(false);
      },
    );

    return () => unsubscribe();
  }, [id, img, idade, nome, statusFallback]);

  // 2. Busca em tempo real os candidatos na coleção "ListaDeAdocao" usando pet.listaAdocaoId
  useEffect(() => {
    const listaId = pet?.listaAdocaoId;
    if (!listaId) {
      setCandidatos([]);
      setIsLoadingCandidatos(false);
      return;
    }

    setIsLoadingCandidatos(true);
    const listaRef = doc(db, FIRESTORE_CONFIG.listaAdocaoCollection, listaId);

    const unsubscribe = onSnapshot(
      listaRef,
      (listaSnap) => {
        if (!listaSnap.exists()) {
          setCandidatos([]);
          setIsCandidatosArray(false);
          setIsLoadingCandidatos(false);
          return;
        }

        const data = listaSnap.data();
        const rawCandidatos =
          data?.[FIRESTORE_CONFIG.listaAdocaoFields.candidatos];

        let listaMapeada: Candidato[] = [];

        if (Array.isArray(rawCandidatos)) {
          setIsCandidatosArray(true);
          listaMapeada = rawCandidatos
            .filter((item) => item && typeof item === "object")
            .map((item, idx) =>
              mapCandidatoItem(String(idx), item, currentUserId),
            );
        } else if (rawCandidatos && typeof rawCandidatos === "object") {
          setIsCandidatosArray(false);
          listaMapeada = Object.entries(rawCandidatos)
            .filter(([, item]) => item && typeof item === "object")
            .map(([key, item]) =>
              mapCandidatoItem(key, item as Record<string, any>, currentUserId),
            );
        } else {
          setIsCandidatosArray(false);
        }

        setCandidatos(listaMapeada);
        setIsLoadingCandidatos(false);
      },
      (error) => {
        console.log("Erro ao buscar lista de adoção no Firestore:", error);
        setIsLoadingCandidatos(false);
      },
    );

    return () => unsubscribe();
  }, [pet?.listaAdocaoId, currentUserId]);

  // Verifica se o usuário atual já está na lista de candidatos
  const jaCandidatado = useMemo(() => {
    if (!currentUserId) return false;
    return candidatos.some((c) => c.userId === currentUserId);
  }, [candidatos, currentUserId]);

  // Ordena por status ('Entrevista marcada' na frente de 'Em análise') e depois por ordem de chegada
  const candidatosOrdenados = useMemo(() => {
    return [...candidatos].sort((a, b) => {
      const diffStatus = STATUS_PRIORITY[a.status] - STATUS_PRIORITY[b.status];
      if (diffStatus !== 0) {
        return diffStatus;
      }
      return a.timestampMs - b.timestampMs;
    });
  }, [candidatos]);

  // Lista de cards preenchida dinamicamente com o map "Perfil" do Firestore
  const profileCardsData = [
    {
      id: "1",
      title: "Saúde",
      icon: "heartbeat" as const,
      description: pet?.perfil.saude ?? "Não informado.",
    },
    {
      id: "2",
      title: "Temperamento",
      icon: "smile-o" as const,
      description: pet?.perfil.temperamento ?? "Não informado.",
    },
    {
      id: "3",
      title: "Castração",
      icon: "check-circle" as const,
      description: pet?.perfil.castracao ?? "Não informado.",
    },
    {
      id: "4",
      title: "Porte",
      icon: "paw" as const,
      description: pet?.perfil.porte ?? "Não informado.",
    },
  ];

  // Registra o usuário atual na coleção "ListaDeAdocao"
  const handleCandidatar = async () => {
    if (jaCandidatado) {
      setModalVisible(true);
      return;
    }

    if (!pet?.listaAdocaoId) {
      setErroCandidatura(
        "Este pet ainda não possui uma lista de adoção vinculada.",
      );
      return;
    }

    if (!currentUser) {
      router.push("/");
      return;
    }

    const { listaAdocaoCollection, listaAdocaoFields } = FIRESTORE_CONFIG;
    const { candidatoFields } = listaAdocaoFields;

    const nomeUsuario =
      currentUser.displayName?.trim() ||
      currentUser.email?.split("@")[0] ||
      "Adotante";

    const novoCandidatoDoc = {
      [candidatoFields.id]: currentUser.uid,
      [candidatoFields.nome]: nomeUsuario,
      [candidatoFields.dataCandidatura]: Timestamp.now(),
      [candidatoFields.isEntrevistaMarcada]: false,
    };

    try {
      setIsEnviandoCandidatura(true);
      setErroCandidatura("");

      const listaRef = doc(db, listaAdocaoCollection, pet.listaAdocaoId);

      if (isCandidatosArray) {
        await updateDoc(listaRef, {
          [listaAdocaoFields.candidatos]: arrayUnion(novoCandidatoDoc),
        });
      } else {
        await setDoc(
          listaRef,
          {
            [listaAdocaoFields.nomePet]: pet.nome,
            [listaAdocaoFields.candidatos]: {
              [currentUser.uid]: novoCandidatoDoc,
            },
          },
          { merge: true },
        );
      }

      setModalVisible(true);
    } catch (error) {
      console.log("Erro ao registrar candidatura:", error);
      setErroCandidatura(
        "Não foi possível registrar sua candidatura. Tente novamente.",
      );
    } finally {
      setIsEnviandoCandidatura(false);
    }
  };

  const handleAbrirListaDeCandidatos = () => {
    setModalVisible(false);
    setCandidatesModalVisible(true);
  };

  const getStatusBadgeStyle = (candidatoStatus: StatusCandidato) => {
    if (candidatoStatus === "Entrevista marcada") {
      return { bg: "#ECFDF5", text: "#047857" };
    }
    return { bg: "#FEF3C7", text: "#B45309" };
  };

  if (isLoading) {
    return (
      <View style={[styles.container, styles.feedbackContainer]}>
        <ActivityIndicator size="large" color="#DC2626" />
        <Text style={styles.feedbackText}>
          Carregando informações do pet...
        </Text>
      </View>
    );
  }

  if (erro || !pet) {
    return (
      <View style={[styles.container, styles.feedbackContainer]}>
        <MaterialCommunityIcons
          name="alert-circle-outline"
          size={48}
          color="#DC2626"
        />
        <Text style={styles.errorTitle}>{erro || "Pet não encontrado."}</Text>
        <Pressable style={styles.errorBackButton} onPress={() => router.back()}>
          <Text style={styles.buttonText}>Voltar</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <View style={isDesktop ? styles.container : styles.containerMobile}>
      <View style={styles.mainContent}>
        {/* Botão de Voltar com Expo Router */}
        <View
          style={[
            styles.backButtonContainer,
            !isDesktop && { display: "none" },
          ]}
        >
          <Pressable style={styles.backButton} onPress={() => router.back()}>
            <MaterialCommunityIcons
              name="arrow-left-drop-circle-outline"
              size={35}
              color="white"
            />
          </Pressable>
        </View>

        <ScrollView
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={!isDesktop ? false : true}
        >
          {/* Seção Principal: Imagem e Dados do Pet */}
          <View
            style={[
              styles.imageWrapper,
              !isDesktop && styles.imageWrapperMobile,
            ]}
          >
            <Image
              source={{ uri: pet.imagem }}
              style={[
                styles.image,
                isDesktop ? styles.imageDesktop : styles.imageMobile,
              ]}
              resizeMode="cover"
            />

            <View
              style={[
                styles.infoContainer,
                !isDesktop && styles.infoContainerMobile,
              ]}
            >
              <Text style={styles.textInfo}>Nome: {pet.nome}</Text>
              <Text style={styles.textInfo}>Status: {pet.status}</Text>
              <Text style={styles.textInfo}>Idade: {pet.idade}</Text>

              <View style={styles.synopsisContainer}>
                <Text style={styles.synopsisTitle}>Sinopse:</Text>
                <Text style={styles.synopsisText}>{pet.sinopse}</Text>
              </View>
            </View>
          </View>

          {/* Seção de Cards (Informações Adicionais do map "Perfil") */}
          <View style={styles.cardsSection}>
            <Text style={styles.cardsSectionTitle}>Informações do Pet</Text>

            <View style={styles.cardRow}>
              {profileCardsData.map((card) => (
                <ProfileCard
                  key={card.id}
                  title={card.title}
                  icon={card.icon}
                  description={card.description}
                  style={
                    isDesktop ? styles.cardItemDesktop : styles.cardItemMobile
                  }
                />
              ))}
            </View>
          </View>
        </ScrollView>

        {/* Barra de Ações Fixa */}
        <View style={styles.moreActions}>
          {erroCandidatura ? (
            <Text style={styles.actionErrorText}>{erroCandidatura}</Text>
          ) : null}

          <View
            style={isDesktop ? styles.actionRowDesktop : styles.actionRowMobile}
          >
            <Pressable
              style={({ hovered }: any) => [
                styles.buttonCandidates,
                isDesktop && styles.buttonDesktopFlex,
                hovered && styles.buttonCandidatesHovered,
              ]}
              onPress={() => setCandidatesModalVisible(true)}
            >
              <MaterialCommunityIcons
                name="account-group-outline"
                size={20}
                color="#DC2626"
              />
              <Text style={styles.buttonCandidatesText}>
                Ver candidatos ({candidatosOrdenados.length})
              </Text>
            </Pressable>

            <Pressable
              style={({ hovered }: any) => [
                styles.buttonCadastro,
                isDesktop && styles.buttonDesktopFlex,
                jaCandidatado && styles.buttonCadastroSuccess,
                hovered &&
                  (jaCandidatado
                    ? styles.buttonCadastroSuccessHovered
                    : styles.buttonCadastroHovered),
              ]}
              onPress={handleCandidatar}
              disabled={isEnviandoCandidatura}
            >
              <Text style={styles.buttonText}>
                {isEnviandoCandidatura
                  ? "Enviando candidatura..."
                  : jaCandidatado
                    ? "Candidatura enviada ✓"
                    : "Candidatar-se para lista de adoção"}
              </Text>
            </Pressable>
          </View>
        </View>
      </View>

      {/* Modal de Confirmação Visual */}
      <Modal
        animationType="fade"
        transparent={true}
        visible={modalVisible}
        onRequestClose={() => setModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          {/* Fundo clicável para fechar o modal */}
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={() => setModalVisible(false)}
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

            <Text style={styles.modalTitle}>Nome adicionado à lista!</Text>
            <Text style={styles.modalMessage}>
              Sua candidatura para adotar{" "}
              <Text style={styles.modalPetName}>{pet.nome}</Text> foi registrada
              na lista de adoção com o status{" "}
              <Text style={styles.modalPetName}>Em análise</Text>.
            </Text>

            <View style={styles.modalButtonsColumn}>
              <Pressable
                style={({ hovered }: any) => [
                  styles.modalCloseButton,
                  hovered && styles.modalCloseButtonHovered,
                ]}
                onPress={handleAbrirListaDeCandidatos}
              >
                <Text style={styles.modalCloseButtonText}>
                  Ver lista de candidatos
                </Text>
              </Pressable>

              <Pressable
                style={({ hovered }: any) => [
                  styles.modalSecondaryButton,
                  hovered && styles.modalSecondaryButtonHovered,
                ]}
                onPress={() => setModalVisible(false)}
              >
                <Text style={styles.modalSecondaryButtonText}>Entendido</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      {/* Modal: Lista de Candidatos à Adoção */}
      <Modal
        animationType="fade"
        transparent={true}
        visible={candidatesModalVisible}
        onRequestClose={() => setCandidatesModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={() => setCandidatesModalVisible(false)}
          />

          <View
            style={[
              styles.listModalCard,
              isDesktop && styles.listModalCardDesktop,
            ]}
          >
            {/* Cabeçalho do Modal */}
            <View style={styles.listModalHeader}>
              <View style={styles.listModalTitleGroup}>
                <Text style={styles.listModalTitle}>Candidatos à adoção</Text>
                <Text style={styles.listModalSubtitle}>
                  Interessados em adotar{" "}
                  <Text style={styles.modalPetName}>{pet.nome}</Text> (
                  {candidatosOrdenados.length})
                </Text>
              </View>

              <TouchableOpacity
                style={styles.listModalCloseIcon}
                onPress={() => setCandidatesModalVisible(false)}
                accessibilityLabel="Fechar lista de candidatos"
              >
                <MaterialCommunityIcons
                  name="close"
                  size={22}
                  color="#4B5563"
                />
              </TouchableOpacity>
            </View>

            {/* Lista de Candidatos */}
            {isLoadingCandidatos ? (
              <View style={styles.candidatesFeedback}>
                <ActivityIndicator size="small" color="#DC2626" />
                <Text style={styles.candidatesEmptyText}>
                  Carregando lista de candidatos...
                </Text>
              </View>
            ) : candidatosOrdenados.length === 0 ? (
              <View style={styles.candidatesFeedback}>
                <MaterialCommunityIcons
                  name="account-heart-outline"
                  size={40}
                  color="#9CA3AF"
                />
                <Text style={styles.candidatesEmptyTitle}>
                  Nenhum candidato ainda
                </Text>
                <Text style={styles.candidatesEmptyText}>
                  Seja o primeiro a se candidatar para adotar {pet.nome}!
                </Text>
              </View>
            ) : (
              <ScrollView
                style={styles.candidatesScroll}
                contentContainerStyle={styles.candidatesScrollContent}
                showsVerticalScrollIndicator={false}
              >
                {candidatosOrdenados.map((candidato, index) => {
                  const badgeColors = getStatusBadgeStyle(candidato.status);
                  return (
                    <View
                      key={candidato.key}
                      style={[
                        styles.candidateItem,
                        candidato.isCurrentUser &&
                          styles.candidateItemHighlight,
                      ]}
                    >
                      <View style={styles.candidateLeft}>
                        <View
                          style={[
                            styles.candidateOrderBadge,
                            candidato.isCurrentUser &&
                              styles.candidateOrderBadgeHighlight,
                          ]}
                        >
                          <Text
                            style={[
                              styles.candidateOrderText,
                              candidato.isCurrentUser &&
                                styles.candidateOrderTextHighlight,
                            ]}
                          >
                            #{index + 1}
                          </Text>
                        </View>

                        <View style={styles.candidateInfo}>
                          <Text style={styles.candidateName}>
                            {candidato.isCurrentUser
                              ? `${candidato.nome} (Você)`
                              : candidato.nome}
                          </Text>
                          <Text style={styles.candidateMeta}>
                            Solicitação em {candidato.dataFormatada}
                          </Text>
                        </View>
                      </View>

                      <View
                        style={[
                          styles.candidateStatusBadge,
                          { backgroundColor: badgeColors.bg },
                        ]}
                      >
                        <Text
                          style={[
                            styles.candidateStatusText,
                            { color: badgeColors.text },
                          ]}
                        >
                          {candidato.status}
                        </Text>
                      </View>
                    </View>
                  );
                })}
              </ScrollView>
            )}

            {/* Rodapé do Modal */}
            <Pressable
              style={({ hovered }: any) => [
                styles.modalCloseButton,
                hovered && styles.modalCloseButtonHovered,
              ]}
              onPress={() => setCandidatesModalVisible(false)}
            >
              <Text style={styles.modalCloseButtonText}>Fechar</Text>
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
    padding: 16,
  },
  containerMobile: {
    flex: 1,
    backgroundColor: "#FFFFFF",
    padding: 10,
  },
  feedbackContainer: {
    justifyContent: "center",
    alignItems: "center",
    gap: 12,
  },
  feedbackText: {
    fontSize: 15,
    color: "#4B5563",
    fontWeight: "500",
  },
  errorTitle: {
    fontSize: 17,
    fontWeight: "bold",
    color: "#111827",
    textAlign: "center",
  },
  errorBackButton: {
    backgroundColor: "#DC2626",
    borderRadius: 8,
    paddingVertical: 10,
    paddingHorizontal: 24,
    marginTop: 4,
  },
  mainContent: {
    flex: 1,
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    overflow: "hidden",
    position: "relative",
  },
  backButtonContainer: {
    position: "absolute",
    top: 20,
    left: 25,
    zIndex: 10,
  },
  backButton: {
    backgroundColor: "rgba(35, 34, 34, 0.67)",
    borderRadius: 20,
    padding: 2,
  },
  scrollContent: {
    flexGrow: 1,
    paddingBottom: 20,
  },
  imageWrapper: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    padding: 16,
    borderBottomWidth: 3,
    borderBottomColor: "#E5E5E5",
  },
  imageWrapperMobile: {
    flexDirection: "column",
    alignItems: "center",
    borderBottomWidth: 0,
  },
  image: {
    borderRadius: 16,
    backgroundColor: "#F6F6F6",
  },
  imageDesktop: {
    width: "50%",
    height: 400,
  },
  imageMobile: {
    width: "100%",
    height: 250,
  },
  infoContainer: {
    marginTop: 16,
    padding: 16,
    paddingLeft: 32,
    flex: 1,
  },
  infoContainerMobile: {
    paddingLeft: 0,
    width: "100%",
  },
  textInfo: {
    fontSize: 18,
    fontWeight: "bold",
    marginBottom: 8,
    color: "#111827",
  },
  synopsisContainer: {
    marginTop: 16,
  },
  synopsisTitle: {
    fontWeight: "bold",
    fontSize: 16,
    marginBottom: 6,
    color: "#111827",
  },
  synopsisText: {
    fontSize: 14,
    color: "#4B5563",
    lineHeight: 20,
  },
  cardsSection: {
    padding: 16,
  },
  cardsSectionTitle: {
    fontSize: 18,
    fontFamily: "Fredoka",
    fontWeight: "bold",
    color: "#111827",
    marginBottom: 12,
  },
  cardRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 12,
    width: "100%",
  },
  cardItemMobile: {
    width: "46.5%",
    minWidth: 130,
    flexShrink: 0,
    flexGrow: 0,
  },
  cardItemDesktop: {
    width: "23.5%",
    minWidth: 160,
    flexShrink: 0,
    flexGrow: 0,
  },
  moreActions: {
    padding: 16,
    borderTopWidth: 1,
    borderTopColor: "#F3F4F6",
    backgroundColor: "#FFFFFF",
  },
  actionErrorText: {
    color: "#DC2626",
    fontSize: 13,
    fontWeight: "600",
    textAlign: "center",
    marginBottom: 10,
  },
  actionRowDesktop: {
    flexDirection: "row",
    gap: 12,
  },
  actionRowMobile: {
    flexDirection: "column-reverse",
    gap: 10,
  },
  buttonDesktopFlex: {
    flex: 1,
  },
  buttonCandidates: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    borderRadius: 8,
    borderWidth: 1.5,
    borderColor: "#DC2626",
    backgroundColor: "#FEF2F2",
    paddingVertical: 12,
    paddingHorizontal: 16,
  },
  buttonCandidatesHovered: {
    backgroundColor: "#FEE2E2",
  },
  buttonCandidatesText: {
    color: "#DC2626",
    fontFamily: "Fredoka",
    fontWeight: "bold",
    fontSize: 15,
    textAlign: "center",
  },
  buttonCadastro: {
    borderRadius: 8,
    backgroundColor: "#DC2626",
    paddingVertical: 12,
    paddingHorizontal: 20,
    alignItems: "center",
    justifyContent: "center",
  },
  buttonCadastroHovered: {
    backgroundColor: "#b51d1d",
  },
  buttonCadastroSuccess: {
    backgroundColor: "#10B981",
  },
  buttonCadastroSuccessHovered: {
    backgroundColor: "#059669",
  },
  buttonText: {
    color: "#F6F6F6",
    fontFamily: "Fredoka",
    fontWeight: "bold",
    fontSize: 16,
    textAlign: "center",
  },
  // Estilos do Modal de Confirmação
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
  modalPetName: {
    fontWeight: "bold",
    color: "#111827",
  },
  modalButtonsColumn: {
    width: "100%",
    gap: 10,
  },
  modalCloseButton: {
    backgroundColor: "#DC2626",
    borderRadius: 8,
    paddingVertical: 12,
    paddingHorizontal: 24,
    width: "100%",
    alignItems: "center",
  },
  modalCloseButtonHovered: {
    backgroundColor: "#b51d1d",
  },
  modalCloseButtonText: {
    color: "#FFFFFF",
    fontFamily: "Fredoka",
    fontWeight: "bold",
    fontSize: 16,
  },
  modalSecondaryButton: {
    backgroundColor: "#F3F4F6",
    borderRadius: 8,
    paddingVertical: 11,
    paddingHorizontal: 24,
    width: "100%",
    alignItems: "center",
  },
  modalSecondaryButtonHovered: {
    backgroundColor: "#E5E7EB",
  },
  modalSecondaryButtonText: {
    color: "#374151",
    fontFamily: "Fredoka",
    fontWeight: "bold",
    fontSize: 15,
  },
  // Estilos do Modal de Lista de Candidatos
  listModalCard: {
    width: "100%",
    maxWidth: 420,
    maxHeight: "82%",
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    padding: 20,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.18,
    shadowRadius: 12,
    elevation: 8,
  },
  listModalCardDesktop: {
    maxWidth: 560,
    padding: 26,
  },
  listModalHeader: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    paddingBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: "#E5E7EB",
    marginBottom: 14,
  },
  listModalTitleGroup: {
    flex: 1,
    paddingRight: 12,
  },
  listModalTitle: {
    fontSize: 20,
    fontFamily: "Fredoka",
    fontWeight: "bold",
    color: "#111827",
    marginBottom: 2,
  },
  listModalSubtitle: {
    fontSize: 14,
    color: "#4B5563",
  },
  listModalCloseIcon: {
    padding: 4,
    borderRadius: 8,
    backgroundColor: "#F3F4F6",
  },
  candidatesFeedback: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 28,
    gap: 8,
    marginBottom: 16,
  },
  candidatesEmptyTitle: {
    fontSize: 16,
    fontWeight: "bold",
    color: "#374151",
  },
  candidatesEmptyText: {
    fontSize: 14,
    color: "#6B7280",
    textAlign: "center",
  },
  candidatesScroll: {
    maxHeight: 340,
    marginBottom: 16,
  },
  candidatesScrollContent: {
    gap: 10,
  },
  candidateItem: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    flexWrap: "wrap",
    gap: 10,
    padding: 12,
    borderRadius: 12,
    backgroundColor: "#F9FAFB",
    borderWidth: 1,
    borderColor: "#E5E7EB",
  },
  candidateItemHighlight: {
    backgroundColor: "#ECFDF5",
    borderColor: "#10B981",
  },
  candidateLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    flex: 1,
    minWidth: 180,
  },
  candidateOrderBadge: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: "#FEE2E2",
    alignItems: "center",
    justifyContent: "center",
  },
  candidateOrderBadgeHighlight: {
    backgroundColor: "#10B981",
  },
  candidateOrderText: {
    fontSize: 13,
    fontWeight: "bold",
    color: "#DC2626",
  },
  candidateOrderTextHighlight: {
    color: "#FFFFFF",
  },
  candidateInfo: {
    flex: 1,
  },
  candidateName: {
    fontSize: 15,
    fontWeight: "bold",
    color: "#111827",
    marginBottom: 2,
  },
  candidateMeta: {
    fontSize: 12,
    color: "#6B7280",
  },
  candidateStatusBadge: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 20,
  },
  candidateStatusText: {
    fontSize: 12,
    fontWeight: "bold",
  },
});
