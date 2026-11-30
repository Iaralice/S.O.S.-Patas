import MaterialCommunityIcons from "@expo/vector-icons/MaterialCommunityIcons";
import { useRouter } from "expo-router";
import {
  collection,
  deleteDoc,
  doc,
  onSnapshot,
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
  TextInput,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from "react-native";
import { db } from "../../firebaseConfig";
import Header from "../components/Header";

interface DenunciaItem {
  id: string;
  cep: string;
  rua: string;
  bairro: string;
  cidade: string;
  estado: string;
  animal: string;
  descricao: string;
  fotos: string[];
  dataRegistro: any;
  usuarioNome: string;
  usuarioEmail: string;
  status: string;
}

const STATUS_LIST = ["Pendente", "Em investigação", "Resolvido", "Arquivado"];

export default function AdminDenuncias() {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const isDesktop = width > 768;

  const [denuncias, setDenuncias] = useState<DenunciaItem[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [search, setSearch] = useState<string>("");
  const [filterStatus, setFilterStatus] = useState<string>("Todos");

  const [selectedDenuncia, setSelectedDenuncia] = useState<DenunciaItem | null>(
    null,
  );
  const [previewFotoUri, setPreviewFotoUri] = useState<string | null>(null);
  const [updating, setUpdating] = useState<boolean>(false);
  const [deleteModalVisible, setDeleteModalVisible] = useState<boolean>(false);

  useEffect(() => {
    const unsub = onSnapshot(
      collection(db, "Denuncias"),
      (snap) => {
        const list: DenunciaItem[] = snap.docs.map((d) => {
          const data = d.data();

          // Extração flexível de fotos (suporta Fotos, fotos, Imagem, imagens, Evidencias)
          const rawFotos =
            data.Fotos ||
            data.fotos ||
            data.Imagem ||
            data.imagens ||
            data.Evidencias ||
            [];

          const fotosArray: string[] = Array.isArray(rawFotos)
            ? rawFotos.map((f) => String(f)).filter(Boolean)
            : typeof rawFotos === "string" && rawFotos.trim()
              ? [rawFotos.trim()]
              : [];

          return {
            id: d.id,
            cep: data.Cep || data.cep || "",
            rua: data.Rua || data.rua || "",
            bairro: data.Bairro || data.bairro || "",
            cidade: data.Cidade || data.cidade || "",
            estado: data.Estado || data.estado || "",
            animal: data.Animal || data.animal || "Animal não informado",
            descricao: data.Descricao || data.descricao || "",
            fotos: fotosArray,
            dataRegistro: data.DataRegistro || data.dataRegistro || null,
            usuarioNome: data.UsuarioNome || data.usuarioNome || "Anônimo",
            usuarioEmail: data.UsuarioEmail || data.usuarioEmail || "",
            status: data.Status || data.status || "Pendente",
          };
        });
        setDenuncias(list);
        setLoading(false);
      },
      (err) => {
        console.log("Erro ao carregar denúncias:", err);
        setLoading(false);
      },
    );

    return () => unsub();
  }, []);

  const denunciasFiltradas = useMemo(() => {
    return denuncias.filter((d) => {
      const q = search.trim().toLowerCase();
      const matchesSearch =
        !q ||
        d.animal.toLowerCase().includes(q) ||
        d.bairro.toLowerCase().includes(q) ||
        d.cidade.toLowerCase().includes(q) ||
        d.descricao.toLowerCase().includes(q) ||
        d.usuarioNome.toLowerCase().includes(q);

      const matchesStatus =
        filterStatus === "Todos" || d.status === filterStatus;

      return matchesSearch && matchesStatus;
    });
  }, [denuncias, search, filterStatus]);

  const handleUpdateStatus = async (novoStatus: string) => {
    if (!selectedDenuncia) return;
    try {
      setUpdating(true);
      const docRef = doc(db, "Denuncias", selectedDenuncia.id);
      await updateDoc(docRef, { Status: novoStatus });
      setSelectedDenuncia((prev) =>
        prev ? { ...prev, status: novoStatus } : null,
      );
      setUpdating(false);
    } catch (error) {
      console.log("Erro ao atualizar status da denúncia:", error);
      setUpdating(false);
    }
  };

  const handleExcluirDenuncia = async () => {
    if (!selectedDenuncia) return;
    try {
      setUpdating(true);
      await deleteDoc(doc(db, "Denuncias", selectedDenuncia.id));
      setUpdating(false);
      setDeleteModalVisible(false);
      setSelectedDenuncia(null);
    } catch (error) {
      console.log("Erro ao excluir denúncia:", error);
      setUpdating(false);
    }
  };

  const formatarData = (val: any) => {
    if (!val) return "Data não informada";
    if (typeof val?.toDate === "function") {
      const d = val.toDate();
      return `${String(d.getDate()).padStart(2, "0")}/${String(d.getMonth() + 1).padStart(2, "0")}/${d.getFullYear()} às ${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
    }
    return String(val);
  };

  const getStatusStyle = (st: string) => {
    if (st === "Resolvido") return { bg: "#ECFDF5", text: "#047857" };
    if (st === "Em investigação") return { bg: "#EFF6FF", text: "#1D4ED8" };
    if (st === "Arquivado") return { bg: "#F3F4F6", text: "#4B5563" };
    return { bg: "#FEF2F2", text: "#DC2626" }; // Pendente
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

            <Text style={styles.title}>Gestão de Denúncias de Maus-Tratos</Text>
            <Text style={styles.subtitle}>
              Acompanhe ocorrências registradas pela comunidade e gerencie o
              processo de investigação.
            </Text>

            {/* Filtros por status */}
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.filterScroll}
            >
              {["Todos", ...STATUS_LIST].map((st) => (
                <TouchableOpacity
                  key={st}
                  style={[
                    styles.filterChip,
                    filterStatus === st && styles.filterChipActive,
                  ]}
                  onPress={() => setFilterStatus(st)}
                >
                  <Text
                    style={[
                      styles.filterChipText,
                      filterStatus === st && styles.filterChipTextActive,
                    ]}
                  >
                    {st}
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>

            {/* Pesquisa */}
            <View style={styles.searchBox}>
              <MaterialCommunityIcons
                name="magnify"
                size={20}
                color="#6B7280"
              />
              <TextInput
                style={styles.searchInput}
                placeholder="Buscar por animal, bairro, cidade ou denunciante..."
                placeholderTextColor="#9CA3AF"
                value={search}
                onChangeText={setSearch}
              />
              {search ? (
                <TouchableOpacity onPress={() => setSearch("")}>
                  <MaterialCommunityIcons
                    name="close-circle"
                    size={18}
                    color="#6B7280"
                  />
                </TouchableOpacity>
              ) : null}
            </View>
          </View>

          {/* Lista de Denúncias */}
          {loading ? (
            <View style={styles.centerBox}>
              <ActivityIndicator size="large" color="#DC2626" />
              <Text style={styles.loadingText}>Carregando denúncias...</Text>
            </View>
          ) : denunciasFiltradas.length === 0 ? (
            <View style={styles.emptyCard}>
              <MaterialCommunityIcons
                name="shield-check-outline"
                size={48}
                color="#10B981"
              />
              <Text style={styles.emptyTitle}>Nenhuma denúncia encontrada</Text>
              <Text style={styles.emptySubtitle}>
                {search || filterStatus !== "Todos"
                  ? "Tente ajustar os filtros de pesquisa."
                  : "Nenhuma ocorrência registrada até o momento."}
              </Text>
            </View>
          ) : (
            <View style={styles.grid}>
              {denunciasFiltradas.map((item) => {
                const stStyle = getStatusStyle(item.status);
                const temFotos = item.fotos.length > 0;

                return (
                  <View
                    key={item.id}
                    style={[
                      styles.card,
                      isDesktop ? styles.cardDesktop : styles.cardMobile,
                    ]}
                  >
                    <View style={styles.cardHeader}>
                      <View style={styles.animalTag}>
                        <MaterialCommunityIcons
                          name="alert-circle-outline"
                          size={18}
                          color="#DC2626"
                        />
                        <Text style={styles.animalText}>{item.animal}</Text>
                      </View>

                      <View
                        style={[
                          styles.statusBadge,
                          { backgroundColor: stStyle.bg },
                        ]}
                      >
                        <Text
                          style={[
                            styles.statusBadgeText,
                            { color: stStyle.text },
                          ]}
                        >
                          {item.status}
                        </Text>
                      </View>
                    </View>

                    <View style={styles.cardBody}>
                      <Text style={styles.locationText}>
                        <MaterialCommunityIcons
                          name="map-marker"
                          size={15}
                          color="#DC2626"
                        />{" "}
                        {item.rua ? `${item.rua}, ` : ""}
                        {item.bairro} — {item.cidade}/{item.estado}
                      </Text>

                      <Text style={styles.descText} numberOfLines={3}>
                        "{item.descricao}"
                      </Text>

                      {/* Pré-visualização das Imagens no Card */}
                      {temFotos && (
                        <View style={styles.cardPhotosRow}>
                          <View style={styles.photoBadge}>
                            <MaterialCommunityIcons
                              name="camera-outline"
                              size={14}
                              color="#DC2626"
                            />
                            <Text style={styles.photoBadgeText}>
                              {item.fotos.length}{" "}
                              {item.fotos.length === 1
                                ? "foto anexada"
                                : "fotos anexadas"}
                            </Text>
                          </View>
                          <ScrollView
                            horizontal
                            showsHorizontalScrollIndicator={false}
                            contentContainerStyle={styles.cardPhotosThumbScroll}
                          >
                            {item.fotos.map((uri, idx) => (
                              <Image
                                key={`${uri}-${idx}`}
                                source={{ uri }}
                                style={styles.cardThumbImage}
                                resizeMode="cover"
                              />
                            ))}
                          </ScrollView>
                        </View>
                      )}

                      <Text style={styles.metaDate}>
                        Registrado em: {formatarData(item.dataRegistro)}
                      </Text>
                    </View>

                    <TouchableOpacity
                      style={styles.cardFooterBtn}
                      onPress={() => setSelectedDenuncia(item)}
                    >
                      <Text style={styles.cardFooterBtnText}>
                        Ver Detalhes e Ações
                      </Text>
                      <MaterialCommunityIcons
                        name="chevron-right"
                        size={18}
                        color="#DC2626"
                      />
                    </TouchableOpacity>
                  </View>
                );
              })}
            </View>
          )}
        </View>
      </ScrollView>

      {/* Modal de Detalhes da Denúncia */}
      <Modal
        animationType="fade"
        transparent={true}
        visible={selectedDenuncia !== null}
        onRequestClose={() => setSelectedDenuncia(null)}
      >
        <View style={styles.modalOverlay}>
          {selectedDenuncia && (
            <View
              style={[styles.modalCard, isDesktop && styles.modalCardDesktop]}
            >
              <View style={styles.modalHeader}>
                <View style={styles.modalTitleRow}>
                  <MaterialCommunityIcons
                    name="alert-circle-outline"
                    size={24}
                    color="#DC2626"
                  />
                  <Text style={styles.modalTitle}>
                    Ocorrência #{selectedDenuncia.id.slice(0, 6)}
                  </Text>
                </View>
                <TouchableOpacity onPress={() => setSelectedDenuncia(null)}>
                  <MaterialCommunityIcons
                    name="close"
                    size={22}
                    color="#4B5563"
                  />
                </TouchableOpacity>
              </View>

              <ScrollView
                style={{ maxHeight: 480 }}
                showsVerticalScrollIndicator={false}
              >
                <View style={styles.detailSection}>
                  <Text style={styles.detailLabel}>Animal envolvido:</Text>
                  <Text style={styles.detailValue}>
                    {selectedDenuncia.animal}
                  </Text>
                </View>

                <View style={styles.detailSection}>
                  <Text style={styles.detailLabel}>Endereço do ocorrido:</Text>
                  <Text style={styles.detailValue}>
                    {selectedDenuncia.rua ? `${selectedDenuncia.rua}, ` : ""}
                    {selectedDenuncia.bairro} — {selectedDenuncia.cidade}/
                    {selectedDenuncia.estado}
                    {selectedDenuncia.cep
                      ? ` (CEP: ${selectedDenuncia.cep})`
                      : ""}
                  </Text>
                </View>

                <View style={styles.detailSection}>
                  <Text style={styles.detailLabel}>
                    Descrição completa dos maus-tratos:
                  </Text>
                  <View style={styles.descBox}>
                    <Text style={styles.descBoxText}>
                      {selectedDenuncia.descricao}
                    </Text>
                  </View>
                </View>

                {/* Seção de Evidências / Fotos Anexadas */}
                <View style={styles.detailSection}>
                  <Text style={styles.detailLabel}>
                    Fotos / Evidências Anexadas ({selectedDenuncia.fotos.length}
                    ):
                  </Text>
                  {selectedDenuncia.fotos.length > 0 ? (
                    <View style={styles.modalPhotosGrid}>
                      {selectedDenuncia.fotos.map((uri, idx) => (
                        <TouchableOpacity
                          key={`${uri}-${idx}`}
                          style={styles.modalPhotoCard}
                          activeOpacity={0.85}
                          onPress={() => setPreviewFotoUri(uri)}
                        >
                          <Image
                            source={{ uri }}
                            style={styles.modalPhotoImage}
                            resizeMode="cover"
                          />
                          <View style={styles.zoomBadge}>
                            <MaterialCommunityIcons
                              name="magnify-plus-outline"
                              size={16}
                              color="#FFFFFF"
                            />
                          </View>
                        </TouchableOpacity>
                      ))}
                    </View>
                  ) : (
                    <Text style={styles.noPhotosText}>
                      Nenhuma foto foi anexada a esta denúncia.
                    </Text>
                  )}
                </View>

                <View style={styles.detailSection}>
                  <Text style={styles.detailLabel}>Denunciante:</Text>
                  <Text style={styles.detailValue}>
                    {selectedDenuncia.usuarioNome}{" "}
                    {selectedDenuncia.usuarioEmail
                      ? `(${selectedDenuncia.usuarioEmail})`
                      : ""}
                  </Text>
                  <Text style={styles.detailSubValue}>
                    Data: {formatarData(selectedDenuncia.dataRegistro)}
                  </Text>
                </View>

                {/* Alteração de Status */}
                <Text style={styles.statusSectionTitle}>
                  Atualizar Status da Ocorrência:
                </Text>
                <View style={styles.statusBtnsRow}>
                  {STATUS_LIST.map((st) => {
                    const isActive = selectedDenuncia.status === st;
                    return (
                      <TouchableOpacity
                        key={st}
                        style={[styles.stBtn, isActive && styles.stBtnActive]}
                        onPress={() => handleUpdateStatus(st)}
                        disabled={updating}
                      >
                        <Text
                          style={[
                            styles.stBtnText,
                            isActive && styles.stBtnTextActive,
                          ]}
                        >
                          {st}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </ScrollView>

              <View style={styles.modalFooter}>
                <TouchableOpacity
                  style={styles.deleteBtn}
                  onPress={() => setDeleteModalVisible(true)}
                >
                  <MaterialCommunityIcons
                    name="trash-can-outline"
                    size={18}
                    color="#DC2626"
                  />
                  <Text style={styles.deleteBtnText}>Excluir Denúncia</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.closeBtn}
                  onPress={() => setSelectedDenuncia(null)}
                >
                  <Text style={styles.closeBtnText}>Fechar</Text>
                </TouchableOpacity>
              </View>
            </View>
          )}
        </View>
      </Modal>

      {/* Modal Lightbox de Foto Ampliada */}
      <Modal
        animationType="fade"
        transparent={true}
        visible={previewFotoUri !== null}
        onRequestClose={() => setPreviewFotoUri(null)}
      >
        <View style={styles.lightboxOverlay}>
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={() => setPreviewFotoUri(null)}
          />
          <View style={styles.lightboxContent}>
            {previewFotoUri && (
              <Image
                source={{ uri: previewFotoUri }}
                style={styles.lightboxImage}
                resizeMode="contain"
              />
            )}
            <TouchableOpacity
              style={styles.lightboxCloseBtn}
              onPress={() => setPreviewFotoUri(null)}
            >
              <MaterialCommunityIcons name="close" size={20} color="#FFFFFF" />
              <Text style={styles.lightboxCloseText}>Fechar Imagem</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Modal de Confirmação de Exclusão */}
      <Modal
        animationType="fade"
        transparent={true}
        visible={deleteModalVisible}
        onRequestClose={() => setDeleteModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.deleteCard}>
            <MaterialCommunityIcons
              name="trash-can-outline"
              size={48}
              color="#DC2626"
            />
            <Text style={styles.deleteTitle}>Excluir esta denúncia?</Text>
            <Text style={styles.deleteMessage}>
              Esta ação removerá permanentemente o registro da denúncia do banco
              de dados.
            </Text>

            <View style={styles.deleteActions}>
              <TouchableOpacity
                style={styles.closeBtn}
                onPress={() => setDeleteModalVisible(false)}
              >
                <Text style={styles.closeBtnText}>Cancelar</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.confirmDeleteBtn}
                onPress={handleExcluirDenuncia}
                disabled={updating}
              >
                {updating ? (
                  <ActivityIndicator color="#FFFFFF" size="small" />
                ) : (
                  <Text style={styles.confirmDeleteBtnText}>Sim, excluir</Text>
                )}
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
    marginBottom: 20,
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
  subtitle: { fontSize: 14, color: "#4B5563", marginTop: 4, marginBottom: 16 },
  filterScroll: { gap: 8, paddingBottom: 12 },
  filterChip: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: "#D1D5DB",
    backgroundColor: "#FAFAFA",
  },
  filterChipActive: { backgroundColor: "#DC2626", borderColor: "#DC2626" },
  filterChipText: { fontSize: 13, fontWeight: "600", color: "#374151" },
  filterChipTextActive: { color: "#FFFFFF" },
  searchBox: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#D1D5DB",
    borderRadius: 8,
    paddingHorizontal: 12,
    height: 42,
    backgroundColor: "#FAFAFA",
    gap: 8,
  },
  searchInput: { flex: 1, height: "100%", color: "#111827" },
  centerBox: { padding: 40, alignItems: "center" },
  loadingText: { marginTop: 12, color: "#4B5563", fontSize: 15 },
  emptyCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    padding: 40,
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#E5E7EB",
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: "bold",
    color: "#111827",
    marginTop: 12,
  },
  emptySubtitle: { fontSize: 14, color: "#6B7280", marginTop: 4 },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 16 },
  card: {
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "#E5E7EB",
    padding: 16,
    justifyContent: "space-between",
  },
  cardMobile: { width: "100%" },
  cardDesktop: { width: "48.8%" },
  cardHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 12,
  },
  animalTag: { flexDirection: "row", alignItems: "center", gap: 6 },
  animalText: {
    fontSize: 16,
    fontFamily: "Fredoka-Bold",
    fontWeight: "bold",
    color: "#111827",
  },
  statusBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 20 },
  statusBadgeText: { fontSize: 12, fontWeight: "bold" },
  cardBody: { marginBottom: 14 },
  locationText: {
    fontSize: 14,
    fontWeight: "600",
    color: "#374151",
    marginBottom: 8,
  },
  descText: {
    fontSize: 13,
    color: "#4B5563",
    lineHeight: 18,
    marginBottom: 8,
    fontStyle: "italic",
  },
  cardPhotosRow: { marginBottom: 10 },
  photoBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    marginBottom: 6,
  },
  photoBadgeText: { fontSize: 12, fontWeight: "bold", color: "#DC2626" },
  cardPhotosThumbScroll: { gap: 8, flexDirection: "row" },
  cardThumbImage: {
    width: 54,
    height: 54,
    borderRadius: 8,
    backgroundColor: "#E5E7EB",
  },
  metaDate: { fontSize: 12, color: "#9CA3AF" },
  cardFooterBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: "#F3F4F6",
  },
  cardFooterBtnText: { color: "#DC2626", fontWeight: "bold", fontSize: 14 },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.5)",
    justifyContent: "center",
    alignItems: "center",
    padding: 16,
  },
  modalCard: {
    width: "100%",
    maxWidth: 540,
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    padding: 24,
  },
  modalCardDesktop: { maxWidth: 640 },
  modalHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 16,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: "#E5E7EB",
  },
  modalTitleRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  modalTitle: {
    fontSize: 18,
    fontFamily: "Fredoka-Bold",
    fontWeight: "bold",
    color: "#111827",
  },
  detailSection: { marginBottom: 12 },
  detailLabel: {
    fontSize: 12,
    fontWeight: "bold",
    color: "#6B7280",
    textTransform: "uppercase",
    marginBottom: 4,
  },
  detailValue: { fontSize: 15, color: "#111827", fontWeight: "500" },
  detailSubValue: { fontSize: 13, color: "#6B7280", marginTop: 2 },
  descBox: {
    backgroundColor: "#F9FAFB",
    borderRadius: 8,
    padding: 12,
    borderWidth: 1,
    borderColor: "#E5E7EB",
    marginTop: 2,
  },
  descBoxText: { fontSize: 14, color: "#374151", lineHeight: 20 },
  modalPhotosGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
    marginTop: 4,
  },
  modalPhotoCard: {
    width: 100,
    height: 100,
    borderRadius: 10,
    overflow: "hidden",
    position: "relative",
    borderWidth: 1,
    borderColor: "#E5E7EB",
  },
  modalPhotoImage: { width: "100%", height: "100%" },
  zoomBadge: {
    position: "absolute",
    bottom: 4,
    right: 4,
    backgroundColor: "rgba(0,0,0,0.6)",
    borderRadius: 12,
    padding: 4,
  },
  noPhotosText: {
    fontSize: 13,
    color: "#9CA3AF",
    fontStyle: "italic",
    marginTop: 2,
  },
  statusSectionTitle: {
    fontSize: 14,
    fontWeight: "bold",
    color: "#111827",
    marginTop: 12,
    marginBottom: 10,
  },
  statusBtnsRow: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  stBtn: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "#D1D5DB",
    backgroundColor: "#FAFAFA",
  },
  stBtnActive: { backgroundColor: "#DC2626", borderColor: "#DC2626" },
  stBtnText: { fontSize: 13, fontWeight: "600", color: "#374151" },
  stBtnTextActive: { color: "#FFFFFF" },
  modalFooter: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: 20,
    paddingTop: 14,
    borderTopWidth: 1,
    borderTopColor: "#E5E7EB",
  },
  deleteBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingVertical: 8,
  },
  deleteBtnText: { color: "#DC2626", fontWeight: "bold", fontSize: 14 },
  closeBtn: {
    backgroundColor: "#F3F4F6",
    borderRadius: 8,
    paddingVertical: 10,
    paddingHorizontal: 20,
  },
  closeBtnText: { color: "#374151", fontWeight: "bold", fontSize: 14 },
  lightboxOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.85)",
    justifyContent: "center",
    alignItems: "center",
    padding: 20,
  },
  lightboxContent: { width: "100%", maxWidth: 700, alignItems: "center" },
  lightboxImage: { width: "100%", height: 420, borderRadius: 12 },
  lightboxCloseBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "#DC2626",
    paddingVertical: 10,
    paddingHorizontal: 20,
    borderRadius: 8,
    marginTop: 16,
  },
  lightboxCloseText: { color: "#FFFFFF", fontWeight: "bold", fontSize: 14 },
  deleteCard: {
    width: "100%",
    maxWidth: 380,
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    padding: 24,
    alignItems: "center",
  },
  deleteTitle: {
    fontSize: 20,
    fontFamily: "Fredoka-Bold",
    fontWeight: "bold",
    color: "#111827",
    marginTop: 12,
  },
  deleteMessage: {
    fontSize: 14,
    color: "#4B5563",
    textAlign: "center",
    marginTop: 8,
    marginBottom: 20,
  },
  deleteActions: { flexDirection: "row", gap: 10, width: "100%" },
  confirmDeleteBtn: {
    flex: 1,
    backgroundColor: "#DC2626",
    borderRadius: 8,
    paddingVertical: 12,
    alignItems: "center",
  },
  confirmDeleteBtnText: { color: "#FFFFFF", fontWeight: "bold", fontSize: 14 },
});
