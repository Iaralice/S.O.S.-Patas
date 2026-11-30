import MaterialCommunityIcons from "@expo/vector-icons/MaterialCommunityIcons";
import { useRouter } from "expo-router";
import {
  collection,
  doc,
  getDoc,
  onSnapshot,
  setDoc,
} from "firebase/firestore";
import React, { useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from "react-native";
import { db } from "../../firebaseConfig";
import Header from "../components/Header";

interface PetSimple {
  id: string;
  nome: string;
  listaAdocaoId: string;
  status: string;
}

interface Candidato {
  id: string;
  nome: string;
  dataCandidatura: any;
  isEntrevistaMarcada: boolean;
  rawObject?: any;
}

function parseCandidateName(item: any): string {
  if (!item) return "Candidato";
  return (
    item.Nome ||
    item.nome ||
    item.Name ||
    item.name ||
    item.UsuarioNome ||
    item.usuarioNome ||
    item.UserName ||
    item.userName ||
    "Candidato sem nome"
  );
}

function parseCandidateId(item: any, fallbackKey: string): string {
  if (!item) return fallbackKey;
  return (
    item.Id ||
    item.id ||
    item.UserId ||
    item.userId ||
    item.uid ||
    item.Uid ||
    fallbackKey
  );
}

function parseCandidateStatus(item: any): boolean {
  if (!item) return false;
  if (typeof item.isEntrevistaMarcada === "boolean")
    return item.isEntrevistaMarcada;
  if (typeof item.EntrevistaMarcada === "boolean")
    return item.EntrevistaMarcada;
  if (typeof item.entrevistaMarcada === "boolean")
    return item.entrevistaMarcada;
  const statusStr = String(item.status || item.Status || "").toLowerCase();
  return statusStr.includes("entrevista");
}

export default function AdminAdocao() {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const isDesktop = width > 768;

  const [pets, setPets] = useState<PetSimple[]>([]);
  const [selectedPet, setSelectedPet] = useState<PetSimple | null>(null);
  const [candidatos, setCandidatos] = useState<Candidato[]>([]);

  const [loadingPets, setLoadingPets] = useState<boolean>(true);
  const [loadingQueue, setLoadingQueue] = useState<boolean>(false);
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  const [filterStatus, setFilterStatus] = useState<
    "Todos" | "Entrevista" | "Analise"
  >("Todos");
  const [search, setSearch] = useState<string>("");

  const [confirmModalVisible, setConfirmModalVisible] =
    useState<boolean>(false);
  const [candidateToToggle, setCandidateToToggle] = useState<Candidato | null>(
    null,
  );

  // 1. Escuta a coleção "Pets"
  useEffect(() => {
    const unsub = onSnapshot(
      collection(db, "Pets"),
      (snap) => {
        const list: PetSimple[] = snap.docs.map((d) => {
          const data = d.data();
          const rawLista =
            data.ListaAdocao || data.listaAdocao || data.ListaDeAdocao;
          let listaAdocaoId = "";

          if (typeof rawLista === "string" && rawLista.trim()) {
            listaAdocaoId = rawLista.trim();
          } else if (rawLista && typeof rawLista === "object" && rawLista.id) {
            listaAdocaoId = rawLista.id;
          }

          // Fallback inteligente: se não houver ID no campo ListaAdocao, usa o ID do próprio Pet
          if (!listaAdocaoId) {
            listaAdocaoId = d.id;
          }

          return {
            id: d.id,
            nome: data.Nome || data.nome || data.name || "Sem nome",
            listaAdocaoId,
            status: data.Status || data.status || "Disponível",
          };
        });

        setPets(list);
        setLoadingPets(false);

        // Seleciona o primeiro pet se nenhum estiver selecionado ou atualiza a referência
        setSelectedPet((prev) => {
          if (!prev && list.length > 0) return list[0];
          if (prev) {
            const updated = list.find((p) => p.id === prev.id);
            if (updated) return updated;
          }
          return prev;
        });
      },
      (err) => {
        console.log("Erro ao carregar pets:", err);
        setLoadingPets(false);
      },
    );

    return () => unsub();
  }, []);

  // 2. Escuta a lista de adoção do pet selecionado em tempo real
  useEffect(() => {
    if (!selectedPet) {
      setCandidatos([]);
      setLoadingQueue(false);
      return;
    }

    setLoadingQueue(true);
    const primaryId = selectedPet.listaAdocaoId || selectedPet.id;
    const listaRef = doc(db, "ListaDeAdocao", primaryId);

    const unsubPrimary = onSnapshot(
      listaRef,
      async (docSnap) => {
        // Se o documento principal não existir e o ID for diferente do ID do Pet, tenta o ID do Pet
        if (!docSnap.exists() && primaryId !== selectedPet.id) {
          try {
            const fallbackRef = doc(db, "ListaDeAdocao", selectedPet.id);
            const fallbackSnap = await getDoc(fallbackRef);
            if (fallbackSnap.exists()) {
              parseAndSetCandidates(fallbackSnap.data());
              setLoadingQueue(false);
              return;
            }
          } catch (e) {
            console.log("Erro no fallback do ID do pet:", e);
          }
        }

        if (!docSnap.exists()) {
          setCandidatos([]);
          setLoadingQueue(false);
          return;
        }

        parseAndSetCandidates(docSnap.data());
        setLoadingQueue(false);
      },
      (err) => {
        console.log("Erro ao escutar lista de adoção:", err);
        setLoadingQueue(false);
      },
    );

    function parseAndSetCandidates(data: any) {
      const rawCandidatos =
        data?.Candidatos ||
        data?.candidatos ||
        data?.Lista ||
        data?.lista ||
        data?.Inscritos ||
        data?.inscritos;

      let parsedList: Candidato[] = [];

      if (Array.isArray(rawCandidatos)) {
        parsedList = rawCandidatos.map((item, idx) => ({
          id: parseCandidateId(item, `cand-${idx}`),
          nome: parseCandidateName(item),
          dataCandidatura:
            item?.DataCandidatura ||
            item?.dataCandidatura ||
            item?.data ||
            item?.Data ||
            null,
          isEntrevistaMarcada: parseCandidateStatus(item),
          rawObject: item,
        }));
      } else if (rawCandidatos && typeof rawCandidatos === "object") {
        parsedList = Object.entries(rawCandidatos).map(
          ([k, v]: [string, any]) => ({
            id: parseCandidateId(v, k),
            nome: parseCandidateName(v),
            dataCandidatura:
              v?.DataCandidatura ||
              v?.dataCandidatura ||
              v?.data ||
              v?.Data ||
              null,
            isEntrevistaMarcada: parseCandidateStatus(v),
            rawObject: v,
          }),
        );
      }

      setCandidatos(parsedList);
    }

    return () => unsubPrimary();
  }, [selectedPet]);

  const candidatosFiltrados = useMemo(() => {
    return candidatos.filter((c) => {
      const matchesSearch =
        !search.trim() ||
        c.nome.toLowerCase().includes(search.trim().toLowerCase());

      const matchesStatus =
        filterStatus === "Todos" ||
        (filterStatus === "Entrevista" && c.isEntrevistaMarcada) ||
        (filterStatus === "Analise" && !c.isEntrevistaMarcada);

      return matchesSearch && matchesStatus;
    });
  }, [candidatos, search, filterStatus]);

  const handleToggleEntrevista = async (cand: Candidato) => {
    if (!selectedPet) return;
    const targetDocId = selectedPet.listaAdocaoId || selectedPet.id;

    try {
      setUpdatingId(cand.id);

      const novaLista = candidatos.map((c) => {
        if (c.id === cand.id) {
          return {
            ...c,
            isEntrevistaMarcada: !c.isEntrevistaMarcada,
          };
        }
        return c;
      });

      // Mapeia de volta para o formato de persistência no Firestore
      const arrayParaGravar = novaLista.map((c) => ({
        Id: c.id,
        Nome: c.nome,
        DataCandidatura: c.dataCandidatura,
        isEntrevistaMarcada: c.isEntrevistaMarcada,
      }));

      const listaRef = doc(db, "ListaDeAdocao", targetDocId);
      await setDoc(
        listaRef,
        {
          NomePet: selectedPet.nome,
          Candidatos: arrayParaGravar,
        },
        { merge: true },
      );

      setUpdatingId(null);
      setConfirmModalVisible(false);
      setCandidateToToggle(null);
    } catch (error) {
      console.log("Erro ao atualizar entrevista:", error);
      setUpdatingId(null);
    }
  };

  const handleRemoverCandidato = async (candId: string) => {
    if (!selectedPet) return;
    const targetDocId = selectedPet.listaAdocaoId || selectedPet.id;

    try {
      setUpdatingId(candId);
      const novaLista = candidatos.filter((c) => c.id !== candId);

      const arrayParaGravar = novaLista.map((c) => ({
        Id: c.id,
        Nome: c.nome,
        DataCandidatura: c.dataCandidatura,
        isEntrevistaMarcada: c.isEntrevistaMarcada,
      }));

      const listaRef = doc(db, "ListaDeAdocao", targetDocId);
      await setDoc(
        listaRef,
        {
          NomePet: selectedPet.nome,
          Candidatos: arrayParaGravar,
        },
        { merge: true },
      );

      setUpdatingId(null);
    } catch (error) {
      console.log("Erro ao remover candidato:", error);
      setUpdatingId(null);
    }
  };

  const formatarData = (val: any) => {
    if (!val) return "Data não informada";
    if (typeof val?.toDate === "function") {
      const d = val.toDate();
      return `${String(d.getDate()).padStart(2, "0")}/${String(d.getMonth() + 1).padStart(2, "0")}/${d.getFullYear()}`;
    }
    if (typeof val === "number") {
      const d = new Date(val);
      if (!isNaN(d.getTime())) {
        return `${String(d.getDate()).padStart(2, "0")}/${String(d.getMonth() + 1).padStart(2, "0")}/${d.getFullYear()}`;
      }
    }
    return String(val);
  };

  return (
    <View style={styles.container}>
      <Header initialTab="Admin" showSearch={false} />

      <ScrollView contentContainerStyle={styles.scrollContent}>
        <View style={isDesktop ? styles.desktopWrapper : styles.mobileWrapper}>
          {/* Top Header */}
          <View style={styles.topHeader}>
            <Pressable style={styles.backBtn} onPress={() => router.back()}>
              <MaterialCommunityIcons
                name="arrow-left"
                size={20}
                color="#374151"
              />
              <Text style={styles.backBtnText}>Voltar ao Painel</Text>
            </Pressable>

            <Text style={styles.title}>
              Gerenciar Filas de Adoção & Entrevistas
            </Text>
            <Text style={styles.subtitle}>
              Selecione o pet para visualizar os interessados e marcar ou
              desmarcar entrevistas.
            </Text>
          </View>

          {/* Seletor de Pets */}
          <View style={styles.petSelectorCard}>
            <Text style={styles.sectionLabel}>Selecione o Pet:</Text>
            {loadingPets ? (
              <ActivityIndicator size="small" color="#DC2626" />
            ) : pets.length === 0 ? (
              <Text style={styles.emptyText}>
                Nenhum pet cadastrado no sistema.
              </Text>
            ) : (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.petChipScroll}
              >
                {pets.map((p) => {
                  const isSelected = selectedPet?.id === p.id;
                  return (
                    <TouchableOpacity
                      key={p.id}
                      style={[
                        styles.petChip,
                        isSelected && styles.petChipSelected,
                      ]}
                      onPress={() => setSelectedPet(p)}
                    >
                      <MaterialCommunityIcons
                        name="paw"
                        size={16}
                        color={isSelected ? "#FFFFFF" : "#DC2626"}
                      />
                      <Text
                        style={[
                          styles.petChipText,
                          isSelected && styles.petChipTextSelected,
                        ]}
                      >
                        {p.nome}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
            )}
          </View>

          {/* Área Principal da Fila */}
          {selectedPet ? (
            <View style={styles.queueCard}>
              <View style={styles.queueHeader}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.queueTitle}>
                    Fila de Adoção: {selectedPet.nome}
                  </Text>
                  <Text style={styles.queueSubtitle}>
                    {candidatos.length}{" "}
                    {candidatos.length === 1
                      ? "candidato na lista"
                      : "candidatos na lista"}
                  </Text>
                </View>

                {/* Filtros */}
                <View style={styles.filterGroup}>
                  <TouchableOpacity
                    style={[
                      styles.filterChip,
                      filterStatus === "Todos" && styles.filterChipActive,
                    ]}
                    onPress={() => setFilterStatus("Todos")}
                  >
                    <Text
                      style={[
                        styles.filterText,
                        filterStatus === "Todos" && styles.filterTextActive,
                      ]}
                    >
                      Todos
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[
                      styles.filterChip,
                      filterStatus === "Entrevista" && styles.filterChipActive,
                    ]}
                    onPress={() => setFilterStatus("Entrevista")}
                  >
                    <Text
                      style={[
                        styles.filterText,
                        filterStatus === "Entrevista" &&
                          styles.filterTextActive,
                      ]}
                    >
                      Entrevistas
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[
                      styles.filterChip,
                      filterStatus === "Analise" && styles.filterChipActive,
                    ]}
                    onPress={() => setFilterStatus("Analise")}
                  >
                    <Text
                      style={[
                        styles.filterText,
                        filterStatus === "Analise" && styles.filterTextActive,
                      ]}
                    >
                      Em análise
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>

              {/* Busca de candidatos */}
              <View style={styles.searchBox}>
                <MaterialCommunityIcons
                  name="magnify"
                  size={18}
                  color="#6B7280"
                />
                <TextInput
                  style={styles.searchInput}
                  placeholder="Pesquisar candidato pelo nome..."
                  placeholderTextColor="#9CA3AF"
                  value={search}
                  onChangeText={setSearch}
                />
              </View>

              {/* Lista */}
              {loadingQueue ? (
                <View style={styles.centerBox}>
                  <ActivityIndicator size="large" color="#DC2626" />
                  <Text style={styles.loadingText}>
                    Carregando candidatos...
                  </Text>
                </View>
              ) : candidatosFiltrados.length === 0 ? (
                <View style={styles.emptyBox}>
                  <MaterialCommunityIcons
                    name="account-search-outline"
                    size={40}
                    color="#9CA3AF"
                  />
                  <Text style={styles.emptyText}>
                    {search
                      ? "Nenhum candidato encontrado na busca."
                      : "Nenhum candidato nesta lista no momento."}
                  </Text>
                </View>
              ) : (
                <View style={styles.candidatesList}>
                  {candidatosFiltrados.map((cand, idx) => {
                    const isUpdating = updatingId === cand.id;
                    return (
                      <View key={cand.id} style={styles.candRow}>
                        <View style={styles.candLeft}>
                          <View style={styles.orderBadge}>
                            <Text style={styles.orderText}>#{idx + 1}</Text>
                          </View>

                          <View>
                            <Text style={styles.candName}>{cand.nome}</Text>
                            <Text style={styles.candMeta}>
                              Solicitado em:{" "}
                              {formatarData(cand.dataCandidatura)}
                            </Text>
                          </View>
                        </View>

                        <View style={styles.candRight}>
                          <View
                            style={[
                              styles.statusBadge,
                              {
                                backgroundColor: cand.isEntrevistaMarcada
                                  ? "#ECFDF5"
                                  : "#FEF3C7",
                              },
                            ]}
                          >
                            <Text
                              style={[
                                styles.statusBadgeText,
                                {
                                  color: cand.isEntrevistaMarcada
                                    ? "#047857"
                                    : "#B45309",
                                },
                              ]}
                            >
                              {cand.isEntrevistaMarcada
                                ? "Entrevista marcada"
                                : "Em análise"}
                            </Text>
                          </View>

                          {/* Botão de Toggle Entrevista */}
                          <TouchableOpacity
                            style={[
                              styles.toggleBtn,
                              cand.isEntrevistaMarcada
                                ? styles.toggleBtnDesmarcar
                                : styles.toggleBtnMarcar,
                            ]}
                            onPress={() => {
                              setCandidateToToggle(cand);
                              setConfirmModalVisible(true);
                            }}
                            disabled={isUpdating}
                          >
                            {isUpdating ? (
                              <ActivityIndicator size="small" color="#FFFFFF" />
                            ) : (
                              <>
                                <MaterialCommunityIcons
                                  name={
                                    cand.isEntrevistaMarcada
                                      ? "calendar-remove"
                                      : "calendar-check"
                                  }
                                  size={16}
                                  color="#FFFFFF"
                                />
                                <Text style={styles.toggleBtnText}>
                                  {cand.isEntrevistaMarcada
                                    ? "Desmarcar"
                                    : "Marcar Entrevista"}
                                </Text>
                              </>
                            )}
                          </TouchableOpacity>

                          {/* Botão Remover */}
                          <TouchableOpacity
                            style={styles.removeBtn}
                            onPress={() => handleRemoverCandidato(cand.id)}
                            disabled={isUpdating}
                          >
                            <MaterialCommunityIcons
                              name="close"
                              size={18}
                              color="#9CA3AF"
                            />
                          </TouchableOpacity>
                        </View>
                      </View>
                    );
                  })}
                </View>
              )}
            </View>
          ) : null}
        </View>
      </ScrollView>

      {/* Modal de Confirmação para Marcar/Desmarcar */}
      <Modal
        animationType="fade"
        transparent={true}
        visible={confirmModalVisible}
        onRequestClose={() => setConfirmModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <MaterialCommunityIcons
              name={
                candidateToToggle?.isEntrevistaMarcada
                  ? "calendar-remove"
                  : "calendar-check"
              }
              size={48}
              color="#DC2626"
            />
            <Text style={styles.modalTitle}>
              {candidateToToggle?.isEntrevistaMarcada
                ? "Desmarcar Entrevista?"
                : "Marcar Entrevista?"}
            </Text>
            <Text style={styles.modalMessage}>
              {candidateToToggle?.isEntrevistaMarcada
                ? `Deseja alterar o status de ${candidateToToggle?.nome} para "Em análise"?`
                : `Deseja confirmar e agendar a entrevista de adoção com ${candidateToToggle?.nome}?`}
            </Text>

            <View style={styles.modalActions}>
              <TouchableOpacity
                style={styles.cancelBtn}
                onPress={() => setConfirmModalVisible(false)}
              >
                <Text style={styles.cancelBtnText}>Cancelar</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.confirmBtn}
                onPress={() =>
                  candidateToToggle && handleToggleEntrevista(candidateToToggle)
                }
              >
                <Text style={styles.confirmBtnText}>Confirmar</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#F6F7F2" },
  scrollContent: { padding: 16, paddingBottom: 40 },
  desktopWrapper: { width: "100%", maxWidth: 1100, alignSelf: "center" },
  mobileWrapper: { width: "100%" },
  topHeader: {
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    padding: 20,
    borderWidth: 1,
    borderColor: "#E5E7EB",
    marginBottom: 16,
  },
  backBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginBottom: 12,
  },
  backBtnText: { fontSize: 14, fontWeight: "600", color: "#374151" },
  title: {
    fontSize: 24,
    fontFamily: "Fredoka-Bold",
    fontWeight: "bold",
    color: "#111827",
  },
  subtitle: { fontSize: 14, color: "#4B5563", marginTop: 4 },
  petSelectorCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: "#E5E7EB",
    marginBottom: 16,
  },
  sectionLabel: {
    fontSize: 14,
    fontWeight: "bold",
    color: "#374151",
    marginBottom: 10,
  },
  petChipScroll: { gap: 10, flexDirection: "row" },
  petChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: "#DC2626",
    backgroundColor: "#FEF2F2",
  },
  petChipSelected: { backgroundColor: "#DC2626", borderColor: "#DC2626" },
  petChipText: { fontSize: 14, fontWeight: "bold", color: "#DC2626" },
  petChipTextSelected: { color: "#FFFFFF" },
  queueCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    padding: 20,
    borderWidth: 1,
    borderColor: "#E5E7EB",
  },
  queueHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    flexWrap: "wrap",
    gap: 12,
    marginBottom: 16,
  },
  queueTitle: {
    fontSize: 20,
    fontFamily: "Fredoka-Bold",
    fontWeight: "bold",
    color: "#111827",
  },
  queueSubtitle: { fontSize: 13, color: "#6B7280", marginTop: 2 },
  filterGroup: { flexDirection: "row", gap: 6 },
  filterChip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "#D1D5DB",
    backgroundColor: "#FAFAFA",
  },
  filterChipActive: { backgroundColor: "#DC2626", borderColor: "#DC2626" },
  filterText: { fontSize: 12, fontWeight: "bold", color: "#374151" },
  filterTextActive: { color: "#FFFFFF" },
  searchBox: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#D1D5DB",
    borderRadius: 8,
    paddingHorizontal: 10,
    height: 38,
    backgroundColor: "#FAFAFA",
    gap: 8,
    marginBottom: 16,
  },
  searchInput: { flex: 1, height: "100%", fontSize: 13 },
  centerBox: { padding: 30, alignItems: "center" },
  loadingText: { marginTop: 10, color: "#6B7280", fontSize: 14 },
  emptyBox: { padding: 30, alignItems: "center" },
  emptyText: {
    marginTop: 8,
    color: "#6B7280",
    fontSize: 14,
    textAlign: "center",
  },
  candidatesList: { gap: 10 },
  candRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    flexWrap: "wrap",
    gap: 12,
    padding: 12,
    borderRadius: 12,
    backgroundColor: "#F9FAFB",
    borderWidth: 1,
    borderColor: "#E5E7EB",
  },
  candLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    flex: 1,
    minWidth: 200,
  },
  orderBadge: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: "#FEE2E2",
    alignItems: "center",
    justifyContent: "center",
  },
  orderText: { fontSize: 13, fontWeight: "bold", color: "#DC2626" },
  candName: { fontSize: 15, fontWeight: "bold", color: "#111827" },
  candMeta: { fontSize: 12, color: "#6B7280", marginTop: 2 },
  candRight: { flexDirection: "row", alignItems: "center", gap: 8 },
  statusBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 20 },
  statusBadgeText: { fontSize: 12, fontWeight: "bold" },
  toggleBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 8,
  },
  toggleBtnMarcar: { backgroundColor: "#10B981" },
  toggleBtnDesmarcar: { backgroundColor: "#F59E0B" },
  toggleBtnText: { color: "#FFFFFF", fontWeight: "bold", fontSize: 12 },
  removeBtn: { padding: 6 },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.5)",
    justifyContent: "center",
    alignItems: "center",
    padding: 16,
  },
  modalCard: {
    width: "100%",
    maxWidth: 380,
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    padding: 24,
    alignItems: "center",
  },
  modalTitle: {
    fontSize: 20,
    fontFamily: "Fredoka-Bold",
    fontWeight: "bold",
    color: "#111827",
    marginTop: 12,
  },
  modalMessage: {
    fontSize: 14,
    color: "#4B5563",
    textAlign: "center",
    marginTop: 8,
    marginBottom: 20,
  },
  modalActions: { flexDirection: "row", gap: 12, width: "100%" },
  cancelBtn: {
    flex: 1,
    backgroundColor: "#F3F4F6",
    borderRadius: 8,
    paddingVertical: 11,
    alignItems: "center",
  },
  cancelBtnText: { color: "#374151", fontWeight: "bold", fontSize: 14 },
  confirmBtn: {
    flex: 1,
    backgroundColor: "#DC2626",
    borderRadius: 8,
    paddingVertical: 11,
    alignItems: "center",
  },
  confirmBtnText: { color: "#FFFFFF", fontWeight: "bold", fontSize: 14 },
});
