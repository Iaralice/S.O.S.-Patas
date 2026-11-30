import MaterialCommunityIcons from "@expo/vector-icons/MaterialCommunityIcons";
import * as ImagePicker from "expo-image-picker";
import { useRouter } from "expo-router";
import {
  addDoc,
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
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from "react-native";
import { db } from "../../firebaseConfig";
import Header from "../components/Header";

interface PetItem {
  id: string;
  nome: string;
  idadeMeses: number;
  imagem: string;
  status: string;
  castrado: boolean;
  listaAdocaoId: string;
  descricao: string;
  perfil: {
    saude: string;
    temperamento: string;
    castracao: string;
    porte: string;
  };
}

const STATUS_OPTIONS = ["Disponível", "Em processo de adoção", "Adotado"];

export default function AdminPets() {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const isDesktop = width > 768;

  const [pets, setPets] = useState<PetItem[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [search, setSearch] = useState<string>("");

  // Modal / Form States
  const [formModalVisible, setFormModalVisible] = useState<boolean>(false);
  const [deleteModalVisible, setDeleteModalVisible] = useState<boolean>(false);
  const [selectedPet, setSelectedPet] = useState<PetItem | null>(null);
  const [saving, setSaving] = useState<boolean>(false);
  const [deleting, setDeleting] = useState<boolean>(false);

  // Form Fields
  const [nome, setNome] = useState("");
  const [idadeMeses, setIdadeMeses] = useState("");
  const [imagem, setImagem] = useState("");
  const [status, setStatus] = useState("Disponível");
  const [castrado, setCastrado] = useState(true);
  const [descricao, setDescricao] = useState("");
  const [saude, setSaude] = useState("");
  const [temperamento, setTemperamento] = useState("");
  const [castracaoTexto, setCastracaoTexto] = useState("");
  const [porte, setPorte] = useState("");
  const [formError, setFormError] = useState("");

  useEffect(() => {
    const unsub = onSnapshot(
      collection(db, "Pets"),
      (snap) => {
        const list: PetItem[] = snap.docs.map((d) => {
          const data = d.data();
          const perfil = data.Perfil || {};
          return {
            id: d.id,
            nome: data.Nome || data.name || "Sem nome",
            idadeMeses:
              typeof data.IdadeMeses === "number" ? data.IdadeMeses : 0,
            imagem: data.Imagem || data.image || "",
            status: data.Status || data.status || "Disponível",
            castrado: typeof data.Castrado === "boolean" ? data.Castrado : true,
            listaAdocaoId: data.ListaAdocao || "",
            descricao: data.Descricao || data.Sinopse || "",
            perfil: {
              saude: perfil.Saude || "",
              temperamento: perfil.Temperamento || "",
              castracao: perfil.Castração || "",
              porte: perfil.Porte || "",
            },
          };
        });
        setPets(list);
        setLoading(false);
      },
      (err) => {
        console.log("Erro ao carregar pets:", err);
        setLoading(false);
      },
    );

    return () => unsub();
  }, []);

  const petsFiltrados = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return pets;
    return pets.filter(
      (p) =>
        p.nome.toLowerCase().includes(q) ||
        p.status.toLowerCase().includes(q) ||
        p.descricao.toLowerCase().includes(q),
    );
  }, [pets, search]);

  const abrirFormulario = (petToEdit?: PetItem) => {
    setFormError("");
    if (petToEdit) {
      setSelectedPet(petToEdit);
      setNome(petToEdit.nome);
      setIdadeMeses(String(petToEdit.idadeMeses));
      setImagem(petToEdit.imagem);
      setStatus(petToEdit.status);
      setCastrado(petToEdit.castrado);
      setDescricao(petToEdit.descricao);
      setSaude(petToEdit.perfil.saude);
      setTemperamento(petToEdit.perfil.temperamento);
      setCastracaoTexto(petToEdit.perfil.castracao);
      setPorte(petToEdit.perfil.porte);
    } else {
      setSelectedPet(null);
      setNome("");
      setIdadeMeses("");
      setImagem("");
      setStatus("Disponível");
      setCastrado(true);
      setDescricao("");
      setSaude("Vacinado, vermifugado e com exames em dia.");
      setTemperamento("Dócil, carinhoso e sociável.");
      setCastracaoTexto("Já castrado.");
      setPorte("Porte médio");
    }
    setFormModalVisible(true);
  };

  const handleEscolherFoto = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      quality: 0.6,
      base64: true,
    });

    if (!result.canceled && result.assets[0]) {
      const asset = result.assets[0];
      if (asset.base64) {
        setImagem(`data:image/jpeg;base64,${asset.base64}`);
      } else {
        setImagem(asset.uri);
      }
    }
  };

  const handleSalvarPet = async () => {
    if (!nome.trim()) {
      setFormError("Informe o nome do pet.");
      return;
    }

    try {
      setSaving(true);
      setFormError("");

      const idadeNum = parseInt(idadeMeses, 10) || 0;

      if (selectedPet) {
        // Edição
        const petRef = doc(db, "Pets", selectedPet.id);
        await updateDoc(petRef, {
          Nome: nome.trim(),
          IdadeMeses: idadeNum,
          Imagem: imagem.trim(),
          Status: status,
          Castrado: castrado,
          Descricao: descricao.trim(),
          Perfil: {
            Saude: saude.trim(),
            Temperamento: temperamento.trim(),
            Castração: castracaoTexto.trim(),
            Porte: porte.trim(),
          },
        });
      } else {
        // Criação: 1. Cria lista de adoção vazia
        const listaRef = await addDoc(collection(db, "ListaDeAdocao"), {
          Candidatos: [],
        });

        // 2. Cria o Pet vinculado à lista
        await addDoc(collection(db, "Pets"), {
          Nome: nome.trim(),
          IdadeMeses: idadeNum,
          Imagem: imagem.trim(),
          Status: status,
          Castrado: castrado,
          ListaAdocao: listaRef.id,
          Descricao: descricao.trim(),
          Perfil: {
            Saude: saude.trim(),
            Temperamento: temperamento.trim(),
            Castração: castracaoTexto.trim(),
            Porte: porte.trim(),
          },
        });
      }

      setSaving(false);
      setFormModalVisible(false);
    } catch (error) {
      console.log("Erro ao salvar pet:", error);
      setSaving(false);
      setFormError("Não foi possível salvar o pet. Tente novamente.");
    }
  };

  const handleExcluirPet = async () => {
    if (!selectedPet) return;
    try {
      setDeleting(true);
      await deleteDoc(doc(db, "Pets", selectedPet.id));
      setDeleting(false);
      setDeleteModalVisible(false);
      setSelectedPet(null);
    } catch (error) {
      console.log("Erro ao excluir pet:", error);
      setDeleting(false);
    }
  };

  const getStatusColor = (st: string) => {
    if (st === "Disponível") return "#10B981";
    if (st === "Em processo de adoção") return "#F59E0B";
    return "#EF4444";
  };

  return (
    <View style={styles.container}>
      <Header initialTab="Admin" showSearch={false} />

      <ScrollView contentContainerStyle={styles.scrollContent}>
        <View style={isDesktop ? styles.desktopWrapper : styles.mobileWrapper}>
          {/* Header Superior da Tela */}
          <View style={styles.topHeader}>
            <Pressable style={styles.backBtn} onPress={() => router.back()}>
              <MaterialCommunityIcons
                name="arrow-left"
                size={20}
                color="#374151"
              />
              <Text style={styles.backBtnText}>Voltar ao Painel</Text>
            </Pressable>

            <View style={styles.titleRow}>
              <View>
                <Text style={styles.title}>Gerenciar Pets</Text>
                <Text style={styles.subtitle}>
                  Cadastre novos animais, edite informações ou remova registros
                  do sistema.
                </Text>
              </View>

              <TouchableOpacity
                style={styles.addBtn}
                onPress={() => abrirFormulario()}
                activeOpacity={0.8}
              >
                <MaterialCommunityIcons
                  name="plus-circle"
                  size={20}
                  color="#FFFFFF"
                />
                <Text style={styles.addBtnText}>Novo Pet</Text>
              </TouchableOpacity>
            </View>

            {/* Barra de Pesquisa */}
            <View style={styles.searchBox}>
              <MaterialCommunityIcons
                name="magnify"
                size={20}
                color="#6B7280"
              />
              <TextInput
                style={styles.searchInput}
                placeholder="Buscar por nome ou status..."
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

          {/* Lista de Pets */}
          {loading ? (
            <View style={styles.centerContainer}>
              <ActivityIndicator size="large" color="#DC2626" />
              <Text style={styles.loadingText}>Carregando pets...</Text>
            </View>
          ) : petsFiltrados.length === 0 ? (
            <View style={styles.emptyCard}>
              <MaterialCommunityIcons
                name="paw-off"
                size={48}
                color="#9CA3AF"
              />
              <Text style={styles.emptyTitle}>Nenhum pet encontrado</Text>
              <Text style={styles.emptySubtitle}>
                {search
                  ? "Tente pesquisar por outro nome."
                  : "Clique no botão acima para cadastrar um pet."}
              </Text>
            </View>
          ) : (
            <View style={styles.grid}>
              {petsFiltrados.map((pet) => {
                const color = getStatusColor(pet.status);
                return (
                  <View
                    key={pet.id}
                    style={[
                      styles.card,
                      isDesktop ? styles.cardDesktop : styles.cardMobile,
                    ]}
                  >
                    <View style={styles.cardMedia}>
                      {pet.imagem ? (
                        <Image
                          source={{ uri: pet.imagem }}
                          style={styles.cardImage}
                          resizeMode="cover"
                        />
                      ) : (
                        <View style={styles.imagePlaceholder}>
                          <MaterialCommunityIcons
                            name="paw"
                            size={40}
                            color="#D1D5DB"
                          />
                        </View>
                      )}

                      <View
                        style={[styles.statusBadge, { backgroundColor: color }]}
                      >
                        <Text style={styles.statusBadgeText}>{pet.status}</Text>
                      </View>
                    </View>

                    <View style={styles.cardContent}>
                      <Text style={styles.petName}>{pet.nome}</Text>
                      <Text style={styles.petMeta}>
                        {pet.idadeMeses}{" "}
                        {pet.idadeMeses === 1 ? "mês" : "meses"} •{" "}
                        {pet.castrado ? "Castrado ✓" : "Não castrado"}
                      </Text>

                      {pet.descricao ? (
                        <Text style={styles.petDesc} numberOfLines={2}>
                          {pet.descricao}
                        </Text>
                      ) : null}
                    </View>

                    <View style={styles.cardActions}>
                      <TouchableOpacity
                        style={styles.actionBtnEdit}
                        onPress={() => abrirFormulario(pet)}
                      >
                        <MaterialCommunityIcons
                          name="pencil-outline"
                          size={18}
                          color="#2563EB"
                        />
                        <Text style={styles.actionBtnEditText}>Editar</Text>
                      </TouchableOpacity>

                      <TouchableOpacity
                        style={styles.actionBtnDelete}
                        onPress={() => {
                          setSelectedPet(pet);
                          setDeleteModalVisible(true);
                        }}
                      >
                        <MaterialCommunityIcons
                          name="trash-can-outline"
                          size={18}
                          color="#DC2626"
                        />
                        <Text style={styles.actionBtnDeleteText}>Excluir</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                );
              })}
            </View>
          )}
        </View>
      </ScrollView>

      {/* Modal Form de Criação/Edição */}
      <Modal
        animationType="fade"
        transparent={true}
        visible={formModalVisible}
        onRequestClose={() => setFormModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <KeyboardAvoidingView
            behavior={Platform.OS === "ios" ? "padding" : undefined}
            style={styles.modalKeyboardWrapper}
          >
            <View
              style={[styles.modalCard, isDesktop && styles.modalCardDesktop]}
            >
              <View style={styles.modalHeader}>
                <Text style={styles.modalTitle}>
                  {selectedPet ? "Editar Pet" : "Cadastrar Novo Pet"}
                </Text>
                <TouchableOpacity onPress={() => setFormModalVisible(false)}>
                  <MaterialCommunityIcons
                    name="close"
                    size={22}
                    color="#4B5563"
                  />
                </TouchableOpacity>
              </View>

              <ScrollView
                style={{ maxHeight: 500 }}
                showsVerticalScrollIndicator={false}
              >
                {formError ? (
                  <Text style={styles.errorText}>{formError}</Text>
                ) : null}

                <View style={styles.fieldGroup}>
                  <Text style={styles.label}>Nome do Pet *</Text>
                  <TextInput
                    style={styles.input}
                    placeholder="Ex: Rex"
                    placeholderTextColor="#9CA3AF"
                    value={nome}
                    onChangeText={setNome}
                  />
                </View>

                <View style={styles.row}>
                  <View style={[styles.fieldGroup, { flex: 1 }]}>
                    <Text style={styles.label}>Idade (em meses)</Text>
                    <TextInput
                      style={styles.input}
                      placeholder="Ex: 12"
                      placeholderTextColor="#9CA3AF"
                      keyboardType="numeric"
                      value={idadeMeses}
                      onChangeText={setIdadeMeses}
                    />
                  </View>

                  <View style={[styles.fieldGroup, { flex: 1 }]}>
                    <Text style={styles.label}>Status</Text>
                    <View style={styles.pickerBox}>
                      {STATUS_OPTIONS.map((st) => (
                        <TouchableOpacity
                          key={st}
                          style={[
                            styles.stChip,
                            status === st && styles.stChipActive,
                          ]}
                          onPress={() => setStatus(st)}
                        >
                          <Text
                            style={[
                              styles.stChipText,
                              status === st && styles.stChipTextActive,
                            ]}
                          >
                            {st}
                          </Text>
                        </TouchableOpacity>
                      ))}
                    </View>
                  </View>
                </View>

                <View style={styles.fieldGroup}>
                  <View style={styles.switchRow}>
                    <Text style={styles.label}>Animal Castrado?</Text>
                    <Switch
                      value={castrado}
                      onValueChange={setCastrado}
                      trackColor={{ false: "#D1D5DB", true: "#FCA5A5" }}
                      thumbColor={castrado ? "#DC2626" : "#9CA3AF"}
                    />
                  </View>
                </View>

                <View style={styles.fieldGroup}>
                  <Text style={styles.label}>Foto do Pet (URL ou Imagem)</Text>
                  <View style={styles.imagePickerRow}>
                    <TextInput
                      style={[styles.input, { flex: 1 }]}
                      placeholder="https://exemplo.com/foto.jpg ou selecione"
                      placeholderTextColor="#9CA3AF"
                      value={imagem}
                      onChangeText={setImagem}
                    />
                    <TouchableOpacity
                      style={styles.pickImgBtn}
                      onPress={handleEscolherFoto}
                    >
                      <MaterialCommunityIcons
                        name="image-plus"
                        size={20}
                        color="#DC2626"
                      />
                    </TouchableOpacity>
                  </View>
                  {imagem ? (
                    <Image
                      source={{ uri: imagem }}
                      style={styles.previewImg}
                      resizeMode="cover"
                    />
                  ) : null}
                </View>

                <View style={styles.fieldGroup}>
                  <Text style={styles.label}>Descrição / Sinopse</Text>
                  <TextInput
                    style={[styles.input, styles.textArea]}
                    placeholder="Conte a história e personalidade do pet..."
                    placeholderTextColor="#9CA3AF"
                    multiline
                    numberOfLines={3}
                    value={descricao}
                    onChangeText={setDescricao}
                  />
                </View>

                <Text style={styles.subSectionTitle}>
                  Ficha de Perfil Detalhada
                </Text>

                <View style={styles.fieldGroup}>
                  <Text style={styles.label}>Saúde</Text>
                  <TextInput
                    style={styles.input}
                    placeholder="Ex: Vacinado e vermifugado"
                    placeholderTextColor="#9CA3AF"
                    value={saude}
                    onChangeText={setSaude}
                  />
                </View>

                <View style={styles.fieldGroup}>
                  <Text style={styles.label}>Temperamento</Text>
                  <TextInput
                    style={styles.input}
                    placeholder="Ex: Brincalhão, dócil"
                    placeholderTextColor="#9CA3AF"
                    value={temperamento}
                    onChangeText={setTemperamento}
                  />
                </View>

                <View style={styles.fieldGroup}>
                  <Text style={styles.label}>Porte</Text>
                  <TextInput
                    style={styles.input}
                    placeholder="Ex: Porte médio, 12kg"
                    placeholderTextColor="#9CA3AF"
                    value={porte}
                    onChangeText={setPorte}
                  />
                </View>
              </ScrollView>

              <View style={styles.modalFooter}>
                <TouchableOpacity
                  style={styles.cancelBtn}
                  onPress={() => setFormModalVisible(false)}
                >
                  <Text style={styles.cancelBtnText}>Cancelar</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.saveBtn}
                  onPress={handleSalvarPet}
                  disabled={saving}
                >
                  {saving ? (
                    <ActivityIndicator color="#FFFFFF" size="small" />
                  ) : (
                    <Text style={styles.saveBtnText}>
                      {selectedPet ? "Salvar Alterações" : "Cadastrar Pet"}
                    </Text>
                  )}
                </TouchableOpacity>
              </View>
            </View>
          </KeyboardAvoidingView>
        </View>
      </Modal>

      {/* Modal de Exclusão */}
      <Modal
        animationType="fade"
        transparent={true}
        visible={deleteModalVisible}
        onRequestClose={() => setDeleteModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.deleteCard}>
            <MaterialCommunityIcons
              name="alert-outline"
              size={48}
              color="#DC2626"
            />
            <Text style={styles.deleteTitle}>Excluir registro?</Text>
            <Text style={styles.deleteMessage}>
              Tem certeza que deseja remover{" "}
              <Text style={{ fontWeight: "bold" }}>{selectedPet?.nome}</Text>?
              Esta ação não pode ser desfeita.
            </Text>

            <View style={styles.deleteActions}>
              <TouchableOpacity
                style={styles.cancelBtn}
                onPress={() => setDeleteModalVisible(false)}
              >
                <Text style={styles.cancelBtnText}>Cancelar</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.confirmDeleteBtn}
                onPress={handleExcluirPet}
                disabled={deleting}
              >
                {deleting ? (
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
  titleRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    flexWrap: "wrap",
    gap: 12,
    marginBottom: 16,
  },
  title: {
    fontSize: 24,
    fontFamily: "Fredoka-Bold",
    fontWeight: "bold",
    color: "#111827",
  },
  subtitle: { fontSize: 14, color: "#4B5563", marginTop: 2 },
  addBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: "#DC2626",
    borderRadius: 8,
    paddingVertical: 10,
    paddingHorizontal: 16,
  },
  addBtnText: {
    color: "#FFFFFF",
    fontFamily: "Fredoka",
    fontWeight: "bold",
    fontSize: 15,
  },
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
  centerContainer: { padding: 40, alignItems: "center" },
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
    overflow: "hidden",
    justifyContent: "space-between",
  },
  cardMobile: { width: "100%" },
  cardDesktop: { width: "31.8%", minWidth: 280 },
  cardMedia: {
    width: "100%",
    height: 180,
    position: "relative",
    backgroundColor: "#F3F4F6",
  },
  cardImage: { width: "100%", height: "100%" },
  imagePlaceholder: { flex: 1, alignItems: "center", justifyContent: "center" },
  statusBadge: {
    position: "absolute",
    top: 10,
    right: 10,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 20,
  },
  statusBadgeText: { color: "#FFFFFF", fontSize: 12, fontWeight: "bold" },
  cardContent: { padding: 16, flex: 1 },
  petName: {
    fontSize: 18,
    fontFamily: "Fredoka-Bold",
    fontWeight: "bold",
    color: "#111827",
  },
  petMeta: { fontSize: 13, color: "#6B7280", marginTop: 2, marginBottom: 8 },
  petDesc: { fontSize: 13, color: "#4B5563", lineHeight: 18 },
  cardActions: {
    flexDirection: "row",
    borderTopWidth: 1,
    borderTopColor: "#F3F4F6",
    padding: 10,
    gap: 8,
  },
  actionBtnEdit: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    backgroundColor: "#EFF6FF",
    borderRadius: 8,
    paddingVertical: 8,
  },
  actionBtnEditText: { color: "#2563EB", fontWeight: "bold", fontSize: 13 },
  actionBtnDelete: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    backgroundColor: "#FEF2F2",
    borderRadius: 8,
    paddingVertical: 8,
  },
  actionBtnDeleteText: { color: "#DC2626", fontWeight: "bold", fontSize: 13 },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.5)",
    justifyContent: "center",
    alignItems: "center",
    padding: 16,
  },
  modalKeyboardWrapper: { width: "100%", alignItems: "center" },
  modalCard: {
    width: "100%",
    maxWidth: 520,
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    padding: 24,
  },
  modalCardDesktop: { maxWidth: 620 },
  modalHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 16,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: "#E5E7EB",
  },
  modalTitle: {
    fontSize: 20,
    fontFamily: "Fredoka-Bold",
    fontWeight: "bold",
    color: "#111827",
  },
  errorText: { color: "#DC2626", fontSize: 13, marginBottom: 12 },
  label: {
    fontSize: 13,
    fontWeight: "bold",
    color: "#374151",
    marginBottom: 6,
  },
  input: {
    borderWidth: 1,
    borderColor: "#D1D5DB",
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 9,
    fontSize: 14,
    color: "#111827",
    backgroundColor: "#FAFAFA",
  },
  textArea: { minHeight: 70, paddingTop: 8 },
  fieldGroup: { marginBottom: 12 },
  row: { flexDirection: "row", gap: 10 },
  pickerBox: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  stChip: {
    paddingHorizontal: 8,
    paddingVertical: 6,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: "#D1D5DB",
    backgroundColor: "#FAFAFA",
  },
  stChipActive: { backgroundColor: "#DC2626", borderColor: "#DC2626" },
  stChipText: { fontSize: 11, fontWeight: "600", color: "#374151" },
  stChipTextActive: { color: "#FFFFFF" },
  switchRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  imagePickerRow: { flexDirection: "row", gap: 8 },
  pickImgBtn: {
    width: 42,
    height: 42,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "#DC2626",
    backgroundColor: "#FEF2F2",
    alignItems: "center",
    justifyContent: "center",
  },
  previewImg: { width: "100%", height: 120, borderRadius: 8, marginTop: 8 },
  subSectionTitle: {
    fontSize: 15,
    fontFamily: "Fredoka-Bold",
    fontWeight: "bold",
    color: "#111827",
    marginTop: 8,
    marginBottom: 10,
  },
  modalFooter: {
    flexDirection: "row",
    gap: 12,
    marginTop: 16,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: "#E5E7EB",
  },
  cancelBtn: {
    flex: 1,
    backgroundColor: "#F3F4F6",
    borderRadius: 8,
    paddingVertical: 12,
    alignItems: "center",
  },
  cancelBtnText: { color: "#374151", fontWeight: "bold", fontSize: 14 },
  saveBtn: {
    flex: 1,
    backgroundColor: "#DC2626",
    borderRadius: 8,
    paddingVertical: 12,
    alignItems: "center",
  },
  saveBtnText: { color: "#FFFFFF", fontWeight: "bold", fontSize: 14 },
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
