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
  Text,
  TextInput,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from "react-native";
import { db } from "../../firebaseConfig";
import Header from "../components/Header";

interface EventoItem {
  id: string;
  titulo: string;
  categoria: "adocao" | "doacao";
  ongNome: string;
  data: string;
  horario: string;
  local: string;
  cidadeEstado: string;
  resumo: string;
  descricaoCompleta: string;
  destaques: string[];
  imagem: string;
}

export default function AdminEventos() {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const isDesktop = width > 768;

  const [eventos, setEventos] = useState<EventoItem[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [search, setSearch] = useState<string>("");
  const [filterCategory, setFilterCategory] = useState<
    "Todos" | "adocao" | "doacao"
  >("Todos");

  // Modal / Form
  const [formModalVisible, setFormModalVisible] = useState<boolean>(false);
  const [deleteModalVisible, setDeleteModalVisible] = useState<boolean>(false);
  const [selectedEvento, setSelectedEvento] = useState<EventoItem | null>(null);
  const [saving, setSaving] = useState<boolean>(false);
  const [deleting, setDeleting] = useState<boolean>(false);

  // Form Fields
  const [titulo, setTitulo] = useState("");
  const [categoria, setCategoria] = useState<"adocao" | "doacao">("adocao");
  const [ongNome, setOngNome] = useState("");
  const [dataEvento, setDataEvento] = useState("");
  const [horario, setHorario] = useState("");
  const [local, setLocal] = useState("");
  const [cidadeEstado, setCidadeEstado] = useState("");
  const [resumo, setResumo] = useState("");
  const [descricaoCompleta, setDescricaoCompleta] = useState("");
  const [destaquesTexto, setDestaquesTexto] = useState("");
  const [imagem, setImagem] = useState("");
  const [formError, setFormError] = useState("");

  useEffect(() => {
    const unsub = onSnapshot(
      collection(db, "Eventos"),
      (snap) => {
        const list: EventoItem[] = snap.docs.map((d) => {
          const data = d.data();
          let rawDestaques = data.Destaques || data.highlights || [];
          if (typeof rawDestaques === "string") {
            rawDestaques = rawDestaques.split("\n").filter(Boolean);
          }

          return {
            id: d.id,
            titulo: data.Titulo || data.title || "Evento sem título",
            categoria: (data.Categoria || data.category || "adocao") as any,
            ongNome: data.OngNome || data.ongName || "",
            data: data.Data || data.date || "",
            horario: data.Horario || data.time || "",
            local: data.Local || data.location || "",
            cidadeEstado: data.CidadeEstado || data.cityState || "",
            resumo: data.Resumo || data.summary || "",
            descricaoCompleta:
              data.DescricaoCompleta || data.fullDescription || "",
            destaques: Array.isArray(rawDestaques) ? rawDestaques : [],
            imagem: data.Imagem || data.image || "",
          };
        });
        setEventos(list);
        setLoading(false);
      },
      (err) => {
        console.log("Erro ao carregar eventos:", err);
        setLoading(false);
      },
    );

    return () => unsub();
  }, []);

  const eventosFiltrados = useMemo(() => {
    return eventos.filter((ev) => {
      const q = search.trim().toLowerCase();
      const matchesSearch =
        !q ||
        ev.titulo.toLowerCase().includes(q) ||
        ev.ongNome.toLowerCase().includes(q) ||
        ev.cidadeEstado.toLowerCase().includes(q);

      const matchesCat =
        filterCategory === "Todos" || ev.categoria === filterCategory;

      return matchesSearch && matchesCat;
    });
  }, [eventos, search, filterCategory]);

  const abrirFormulario = (eventoToEdit?: EventoItem) => {
    setFormError("");
    if (eventoToEdit) {
      setSelectedEvento(eventoToEdit);
      setTitulo(eventoToEdit.titulo);
      setCategoria(eventoToEdit.categoria);
      setOngNome(eventoToEdit.ongNome);
      setDataEvento(eventoToEdit.data);
      setHorario(eventoToEdit.horario);
      setLocal(eventoToEdit.local);
      setCidadeEstado(eventoToEdit.cidadeEstado);
      setResumo(eventoToEdit.resumo);
      setDescricaoCompleta(eventoToEdit.descricaoCompleta);
      setDestaquesTexto(eventoToEdit.destaques.join("\n"));
      setImagem(eventoToEdit.imagem);
    } else {
      setSelectedEvento(null);
      setTitulo("");
      setCategoria("adocao");
      setOngNome("");
      setDataEvento("");
      setHorario("09h às 17h");
      setLocal("");
      setCidadeEstado("");
      setResumo("");
      setDescricaoCompleta("");
      setDestaquesTexto("Documento com foto\nComprovante de residência");
      setImagem("");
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

  const handleSalvarEvento = async () => {
    if (
      !titulo.trim() ||
      !ongNome.trim() ||
      !dataEvento.trim() ||
      !cidadeEstado.trim()
    ) {
      setFormError("Preencha título, ONG, data e cidade/estado.");
      return;
    }

    try {
      setSaving(true);
      setFormError("");

      const destaquesArray = destaquesTexto
        .split("\n")
        .map((s) => s.trim())
        .filter(Boolean);

      const payload = {
        Titulo: titulo.trim(),
        Categoria: categoria,
        OngNome: ongNome.trim(),
        Data: dataEvento.trim(),
        Horario: horario.trim(),
        Local: local.trim(),
        CidadeEstado: cidadeEstado.trim(),
        Resumo: resumo.trim(),
        DescricaoCompleta: descricaoCompleta.trim(),
        Destaques: destaquesArray,
        Imagem: imagem.trim(),
      };

      if (selectedEvento) {
        // Edição
        const docRef = doc(db, "Eventos", selectedEvento.id);
        await updateDoc(docRef, payload);
      } else {
        // Criação
        await addDoc(collection(db, "Eventos"), payload);
      }

      setSaving(false);
      setFormModalVisible(false);
    } catch (error) {
      console.log("Erro ao salvar evento:", error);
      setSaving(false);
      setFormError("Não foi possível salvar o evento. Tente novamente.");
    }
  };

  const handleExcluirEvento = async () => {
    if (!selectedEvento) return;
    try {
      setDeleting(true);
      await deleteDoc(doc(db, "Eventos", selectedEvento.id));
      setDeleting(false);
      setDeleteModalVisible(false);
      setSelectedEvento(null);
    } catch (error) {
      console.log("Erro ao excluir evento:", error);
      setDeleting(false);
    }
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

            <View style={styles.titleRow}>
              <View>
                <Text style={styles.title}>Gerenciar Eventos e Campanhas</Text>
                <Text style={styles.subtitle}>
                  Crie feiras de adoção presencial e campanhas de arrecadação de
                  doações.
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
                <Text style={styles.addBtnText}>Novo Evento</Text>
              </TouchableOpacity>
            </View>

            {/* Filtros */}
            <View style={styles.filterRow}>
              <TouchableOpacity
                style={[
                  styles.filterChip,
                  filterCategory === "Todos" && styles.filterChipActive,
                ]}
                onPress={() => setFilterCategory("Todos")}
              >
                <Text
                  style={[
                    styles.filterChipText,
                    filterCategory === "Todos" && styles.filterChipTextActive,
                  ]}
                >
                  Todos
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.filterChip,
                  filterCategory === "adocao" && styles.filterChipActive,
                ]}
                onPress={() => setFilterCategory("adocao")}
              >
                <Text
                  style={[
                    styles.filterChipText,
                    filterCategory === "adocao" && styles.filterChipTextActive,
                  ]}
                >
                  Feiras de Adoção
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.filterChip,
                  filterCategory === "doacao" && styles.filterChipActive,
                ]}
                onPress={() => setFilterCategory("doacao")}
              >
                <Text
                  style={[
                    styles.filterChipText,
                    filterCategory === "doacao" && styles.filterChipTextActive,
                  ]}
                >
                  Campanhas de Doação
                </Text>
              </TouchableOpacity>
            </View>

            {/* Pesquisa */}
            <View style={styles.searchBox}>
              <MaterialCommunityIcons
                name="magnify"
                size={20}
                color="#6B7280"
              />
              <TextInput
                style={styles.searchInput}
                placeholder="Buscar por evento, ONG ou cidade..."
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

          {/* Lista de Eventos */}
          {loading ? (
            <View style={styles.centerBox}>
              <ActivityIndicator size="large" color="#DC2626" />
              <Text style={styles.loadingText}>Carregando eventos...</Text>
            </View>
          ) : eventosFiltrados.length === 0 ? (
            <View style={styles.emptyCard}>
              <MaterialCommunityIcons
                name="calendar-search"
                size={48}
                color="#9CA3AF"
              />
              <Text style={styles.emptyTitle}>Nenhum evento encontrado</Text>
              <Text style={styles.emptySubtitle}>
                {search
                  ? "Tente buscar com outro termo."
                  : "Clique no botão acima para criar um evento."}
              </Text>
            </View>
          ) : (
            <View style={styles.grid}>
              {eventosFiltrados.map((item) => {
                const isAdoption = item.categoria === "adocao";
                return (
                  <View
                    key={item.id}
                    style={[
                      styles.card,
                      isDesktop ? styles.cardDesktop : styles.cardMobile,
                    ]}
                  >
                    {item.imagem ? (
                      <Image
                        source={{ uri: item.imagem }}
                        style={styles.cardImage}
                        resizeMode="cover"
                      />
                    ) : (
                      <View
                        style={[
                          styles.cardBanner,
                          isAdoption
                            ? styles.bannerAdoption
                            : styles.bannerDonation,
                        ]}
                      >
                        <MaterialCommunityIcons
                          name={isAdoption ? "paw" : "hand-heart-outline"}
                          size={36}
                          color={isAdoption ? "#059669" : "#D97706"}
                        />
                        <View
                          style={[
                            styles.badge,
                            isAdoption
                              ? styles.badgeAdoption
                              : styles.badgeDonation,
                          ]}
                        >
                          <Text style={styles.badgeText}>
                            {isAdoption
                              ? "Feira de Adoção"
                              : "Campanha de Doação"}
                          </Text>
                        </View>
                      </View>
                    )}

                    <View style={styles.cardContent}>
                      <Text style={styles.ongLabel}>{item.ongNome}</Text>
                      <Text style={styles.eventTitle}>{item.titulo}</Text>
                      <Text style={styles.eventMeta}>
                        <MaterialCommunityIcons
                          name="calendar-clock"
                          size={14}
                          color="#DC2626"
                        />{" "}
                        {item.data} • {item.horario}
                      </Text>
                      <Text style={styles.eventMeta}>
                        <MaterialCommunityIcons
                          name="map-marker"
                          size={14}
                          color="#DC2626"
                        />{" "}
                        {item.local} ({item.cidadeEstado})
                      </Text>
                    </View>

                    <View style={styles.cardActions}>
                      <TouchableOpacity
                        style={styles.actionBtnEdit}
                        onPress={() => abrirFormulario(item)}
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
                          setSelectedEvento(item);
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

      {/* Modal de Formulário de Evento */}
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
                  {selectedEvento ? "Editar Evento" : "Novo Evento / Campanha"}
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
                  <Text style={styles.label}>Título do Evento *</Text>
                  <TextInput
                    style={styles.input}
                    placeholder="Ex: Mega Feira de Adoção"
                    placeholderTextColor="#9CA3AF"
                    value={titulo}
                    onChangeText={setTitulo}
                  />
                </View>

                <View style={styles.row}>
                  <View style={[styles.fieldGroup, { flex: 1 }]}>
                    <Text style={styles.label}>Categoria</Text>
                    <View style={styles.catBox}>
                      <TouchableOpacity
                        style={[
                          styles.catBtn,
                          categoria === "adocao" && styles.catBtnActive,
                        ]}
                        onPress={() => setCategoria("adocao")}
                      >
                        <Text
                          style={[
                            styles.catBtnText,
                            categoria === "adocao" && styles.catBtnTextActive,
                          ]}
                        >
                          Adoção
                        </Text>
                      </TouchableOpacity>

                      <TouchableOpacity
                        style={[
                          styles.catBtn,
                          categoria === "doacao" && styles.catBtnActive,
                        ]}
                        onPress={() => setCategoria("doacao")}
                      >
                        <Text
                          style={[
                            styles.catBtnText,
                            categoria === "doacao" && styles.catBtnTextActive,
                          ]}
                        >
                          Doação
                        </Text>
                      </TouchableOpacity>
                    </View>
                  </View>

                  <View style={[styles.fieldGroup, { flex: 1 }]}>
                    <Text style={styles.label}>Nome da ONG *</Text>
                    <TextInput
                      style={styles.input}
                      placeholder="Ex: Instituto Amor Animal"
                      placeholderTextColor="#9CA3AF"
                      value={ongNome}
                      onChangeText={setOngNome}
                    />
                  </View>
                </View>

                <View style={styles.row}>
                  <View style={[styles.fieldGroup, { flex: 1 }]}>
                    <Text style={styles.label}>Data *</Text>
                    <TextInput
                      style={styles.input}
                      placeholder="Ex: Sáb, 22 de Nov"
                      placeholderTextColor="#9CA3AF"
                      value={dataEvento}
                      onChangeText={setDataEvento}
                    />
                  </View>

                  <View style={[styles.fieldGroup, { flex: 1 }]}>
                    <Text style={styles.label}>Horário</Text>
                    <TextInput
                      style={styles.input}
                      placeholder="Ex: 09h às 16h"
                      placeholderTextColor="#9CA3AF"
                      value={horario}
                      onChangeText={setHorario}
                    />
                  </View>
                </View>

                <View style={styles.row}>
                  <View style={[styles.fieldGroup, { flex: 1 }]}>
                    <Text style={styles.label}>Local / Endereço</Text>
                    <TextInput
                      style={styles.input}
                      placeholder="Ex: Parque Municipal - Portão 3"
                      placeholderTextColor="#9CA3AF"
                      value={local}
                      onChangeText={setLocal}
                    />
                  </View>

                  <View style={[styles.fieldGroup, { flex: 1 }]}>
                    <Text style={styles.label}>Cidade/Estado *</Text>
                    <TextInput
                      style={styles.input}
                      placeholder="Ex: Sobral/CE"
                      placeholderTextColor="#9CA3AF"
                      value={cidadeEstado}
                      onChangeText={setCidadeEstado}
                    />
                  </View>
                </View>

                <View style={styles.fieldGroup}>
                  <Text style={styles.label}>
                    Imagem do Evento (URL ou Seleção)
                  </Text>
                  <View style={styles.imagePickerRow}>
                    <TextInput
                      style={[styles.input, { flex: 1 }]}
                      placeholder="https://exemplo.com/banner.jpg"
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
                  <Text style={styles.label}>Resumo do Evento</Text>
                  <TextInput
                    style={styles.input}
                    placeholder="Breve frase explicativa para o card..."
                    placeholderTextColor="#9CA3AF"
                    value={resumo}
                    onChangeText={setResumo}
                  />
                </View>

                <View style={styles.fieldGroup}>
                  <Text style={styles.label}>Descrição Detalhada</Text>
                  <TextInput
                    style={[styles.input, styles.textArea]}
                    placeholder="Explique detalhadamente como funcionará..."
                    placeholderTextColor="#9CA3AF"
                    multiline
                    numberOfLines={3}
                    value={descricaoCompleta}
                    onChangeText={setDescricaoCompleta}
                  />
                </View>

                <View style={styles.fieldGroup}>
                  <Text style={styles.label}>
                    Destaques / O que levar (um por linha)
                  </Text>
                  <TextInput
                    style={[styles.input, styles.textArea]}
                    placeholder="Levar documento com foto&#10;Comprovante de residência"
                    placeholderTextColor="#9CA3AF"
                    multiline
                    numberOfLines={3}
                    value={destaquesTexto}
                    onChangeText={setDestaquesTexto}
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
                  onPress={handleSalvarEvento}
                  disabled={saving}
                >
                  {saving ? (
                    <ActivityIndicator color="#FFFFFF" size="small" />
                  ) : (
                    <Text style={styles.saveBtnText}>
                      {selectedEvento ? "Salvar Alterações" : "Criar Evento"}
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
              name="trash-can-outline"
              size={48}
              color="#DC2626"
            />
            <Text style={styles.deleteTitle}>Excluir evento?</Text>
            <Text style={styles.deleteMessage}>
              Tem certeza que deseja remover{" "}
              <Text style={{ fontWeight: "bold" }}>
                {selectedEvento?.titulo}
              </Text>
              ?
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
                onPress={handleExcluirEvento}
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
  filterRow: { flexDirection: "row", gap: 8, marginBottom: 12 },
  filterChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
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
    overflow: "hidden",
    justifyContent: "space-between",
  },
  cardMobile: { width: "100%" },
  cardDesktop: { width: "48.8%" },
  cardImage: { width: "100%", height: 160 },
  cardBanner: {
    padding: 16,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  bannerAdoption: { backgroundColor: "#ECFDF5" },
  bannerDonation: { backgroundColor: "#FFFBEB" },
  badge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 20 },
  badgeAdoption: { backgroundColor: "#D1FAE5" },
  badgeDonation: { backgroundColor: "#FEF3C7" },
  badgeText: { fontSize: 12, fontWeight: "bold", color: "#065F46" },
  cardContent: { padding: 16, flex: 1 },
  ongLabel: {
    fontSize: 12,
    fontWeight: "bold",
    color: "#6B7280",
    textTransform: "uppercase",
    marginBottom: 2,
  },
  eventTitle: {
    fontSize: 18,
    fontFamily: "Fredoka-Bold",
    fontWeight: "bold",
    color: "#111827",
    marginBottom: 8,
  },
  eventMeta: { fontSize: 13, color: "#4B5563", marginBottom: 4 },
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
  catBox: { flexDirection: "row", gap: 6 },
  catBtn: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: "#D1D5DB",
    alignItems: "center",
  },
  catBtnActive: { backgroundColor: "#DC2626", borderColor: "#DC2626" },
  catBtnText: { fontSize: 13, fontWeight: "bold", color: "#374151" },
  catBtnTextActive: { color: "#FFFFFF" },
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
