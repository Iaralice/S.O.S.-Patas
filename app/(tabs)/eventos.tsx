import { Ionicons } from "@expo/vector-icons";
import MaterialCommunityIcons from "@expo/vector-icons/MaterialCommunityIcons";
import { collection, getDocs, onSnapshot } from "firebase/firestore";
import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Image,
  Modal,
  Pressable,
  RefreshControl,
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

// ============================================================================
// CONFIGURAÇÃO DO FIRESTORE — ESTRUTURA DA COLEÇÃO DE EVENTOS E CAMPANHAS
// ============================================================================
const FIRESTORE_CONFIG = {
  // 1. Nome exato da coleção no Firestore
  collectionName: "Eventos",

  // 2. Nomes exatos dos campos em cada documento da coleção
  fields: {
    title: "Titulo", // ex: 'Titulo' ou 'title'
    category: "Categoria", // ex: 'adocao' ou 'doacao'
    ongName: "OngNome", // ex: 'OngNome' ou 'ongName'
    date: "Data", // ex: 'Data' ou 'date'
    time: "Horario", // ex: 'Horario' ou 'time'
    location: "Local", // ex: 'Local' ou 'location'
    cityState: "CidadeEstado", // ex: 'CidadeEstado' ou 'cityState'
    summary: "Resumo", // ex: 'Resumo' ou 'summary'
    fullDescription: "DescricaoCompleta", // ex: 'DescricaoCompleta' ou 'fullDescription'
    highlights: "Destaques", // array de strings: ['Documento com foto', 'Caixa de transporte']
    image: "Imagem", // URL da imagem do evento (opcional)
  },
};

type EventCategory = "adocao" | "doacao";
type FilterOption = "Todos" | "Feira de Adoção" | "Campanha de Doação";

interface EventItem {
  id: string;
  title: string;
  category: EventCategory;
  ongName: string;
  date: string;
  time: string;
  location: string;
  cityState: string;
  summary: string;
  fullDescription: string;
  highlights: string[];
  image?: string;
}

const FILTER_OPTIONS: FilterOption[] = [
  "Todos",
  "Feira de Adoção",
  "Campanha de Doação",
];

function mapDocToEvent(id: string, data: Record<string, any>): EventItem {
  const { fields } = FIRESTORE_CONFIG;

  const categoryRaw =
    data[fields.category] ?? data.category ?? data.categoria ?? "adocao";
  const categoryNormalized =
    typeof categoryRaw === "string" && categoryRaw.toLowerCase().includes("doa")
      ? "doacao"
      : "adocao";

  const highlightsRaw =
    data[fields.highlights] ?? data.highlights ?? data.destaques ?? [];
  const highlightsList = Array.isArray(highlightsRaw)
    ? highlightsRaw.map(String)
    : [];

  return {
    id,
    title: String(
      data[fields.title] ?? data.title ?? data.titulo ?? "Evento sem título",
    ),
    category: categoryNormalized,
    ongName: String(
      data[fields.ongName] ?? data.ongName ?? data.ong ?? "ONG parceira",
    ),
    date: String(data[fields.date] ?? data.date ?? "Data a definir"),
    time: String(data[fields.time] ?? data.time ?? "Horário a definir"),
    location: String(
      data[fields.location] ?? data.location ?? "Local a definir",
    ),
    cityState: String(data[fields.cityState] ?? data.cityState ?? ""),
    summary: String(data[fields.summary] ?? data.summary ?? ""),
    fullDescription: String(
      data[fields.fullDescription] ??
        data.fullDescription ??
        data.descricao ??
        "Sem descrição informada.",
    ),
    highlights: highlightsList,
    image: data[fields.image] ?? data.image ?? undefined,
  };
}

export default function Eventos() {
  const { width } = useWindowDimensions();
  const isDesktop = width > 768;
  const isWideDesktop = width > 1050;

  const [eventos, setEventos] = useState<EventItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [erro, setErro] = useState("");

  const [selectedFilter, setSelectedFilter] = useState<FilterOption>("Todos");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedEvent, setSelectedEvent] = useState<EventItem | null>(null);
  const [confirmedIds, setConfirmedIds] = useState<string[]>([]);

  // Escuta a coleção "Eventos" no Firestore em tempo real
  useEffect(() => {
    setIsLoading(true);
    setErro("");

    const eventosRef = collection(db, FIRESTORE_CONFIG.collectionName);
    const unsubscribe = onSnapshot(
      eventosRef,
      (snapshot) => {
        const listaEventos: EventItem[] = snapshot.docs.map((doc) =>
          mapDocToEvent(doc.id, doc.data()),
        );
        setEventos(listaEventos);
        setIsLoading(false);
        setIsRefreshing(false);
      },
      (error) => {
        console.log("Erro ao buscar eventos do Firestore:", error);
        setErro("Não foi possível carregar os eventos. Verifique sua conexão.");
        setIsLoading(false);
        setIsRefreshing(false);
      },
    );

    return () => unsubscribe();
  }, []);

  // Recarregamento manual (pull-to-refresh ou tentar novamente)
  const handleRecarregar = useCallback(async () => {
    try {
      setIsRefreshing(true);
      setErro("");
      const snapshot = await getDocs(
        collection(db, FIRESTORE_CONFIG.collectionName),
      );
      const listaEventos: EventItem[] = snapshot.docs.map((doc) =>
        mapDocToEvent(doc.id, doc.data()),
      );
      setEventos(listaEventos);
    } catch (error) {
      console.log("Erro ao recarregar eventos:", error);
      setErro("Não foi possível carregar os eventos.");
    } finally {
      setIsRefreshing(false);
      setIsLoading(false);
    }
  }, []);

  // Normaliza texto para a busca
  const normalizarTexto = (texto: string) =>
    texto
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .trim();

  // Filtra eventos por categoria e termo de pesquisa
  const filteredEvents = useMemo(() => {
    const query = normalizarTexto(searchQuery);

    return eventos.filter((item) => {
      const matchesCategory =
        selectedFilter === "Todos" ||
        (selectedFilter === "Feira de Adoção" && item.category === "adocao") ||
        (selectedFilter === "Campanha de Doação" && item.category === "doacao");

      if (!matchesCategory) return false;
      if (!query) return true;

      return (
        normalizarTexto(item.title).includes(query) ||
        normalizarTexto(item.ongName).includes(query) ||
        normalizarTexto(item.cityState).includes(query) ||
        normalizarTexto(item.location).includes(query) ||
        normalizarTexto(item.summary).includes(query)
      );
    });
  }, [eventos, selectedFilter, searchQuery]);

  const handleConfirmParticipation = (eventId: string) => {
    setConfirmedIds((prev) =>
      prev.includes(eventId) ? prev : [...prev, eventId],
    );
  };

  const getCardWidthStyle = () => {
    if (!isDesktop) return styles.cardMobile;
    if (isWideDesktop) return styles.cardDesktopThreeCols;
    return styles.cardDesktopTwoCols;
  };

  const isSelectedEventConfirmed = selectedEvent
    ? confirmedIds.includes(selectedEvent.id)
    : false;

  return (
    <View style={styles.container}>
      {/* Header reutilizado com busca integrada no Desktop */}
      <Header
        initialTab="Eventos"
        searchValue={searchQuery}
        onSearchChange={setSearchQuery}
        showSearch={true}
      />

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl
            refreshing={isRefreshing}
            onRefresh={handleRecarregar}
            colors={["#DC2626"]}
            tintColor="#DC2626"
          />
        }
      >
        <View style={isDesktop ? styles.desktopWrapper : styles.mobileWrapper}>
          {/* Busca no Celular (mesmo padrão do index) */}
          {!isDesktop && (
            <View style={styles.searchContainerMobile}>
              <TextInput
                style={styles.searchInput}
                placeholder="Buscar evento, ONG ou cidade..."
                placeholderTextColor="#9CA3AF"
                value={searchQuery}
                onChangeText={setSearchQuery}
              />
              <Ionicons name="search" size={20} color="#6B7280" />
            </View>
          )}

          {/* Título e Introdução */}
          <View style={styles.topSection}>
            <Text style={styles.title}>Eventos e Campanhas</Text>
            <Text style={styles.subtitle}>
              Participe de feiras de adoção presencial ou apoie campanhas de
              doação promovidas por ONGs parceiras.
            </Text>

            {/* Filtros por categoria */}
            <View style={styles.filtersRow}>
              {FILTER_OPTIONS.map((filter) => {
                const isActive = selectedFilter === filter;
                return (
                  <TouchableOpacity
                    key={filter}
                    activeOpacity={0.75}
                    style={[
                      styles.filterChip,
                      isActive && styles.filterChipActive,
                    ]}
                    onPress={() => setSelectedFilter(filter)}
                  >
                    <Text
                      style={[
                        styles.filterChipText,
                        isActive && styles.filterChipTextActive,
                      ]}
                    >
                      {filter}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>

          {/* Feedback de Carregamento ou Erro */}
          {isLoading ? (
            <View style={styles.feedbackContainer}>
              <ActivityIndicator size="large" color="#DC2626" />
              <Text style={styles.feedbackText}>Carregando eventos...</Text>
            </View>
          ) : erro ? (
            <View style={styles.feedbackContainer}>
              <MaterialCommunityIcons
                name="cloud-off-outline"
                size={48}
                color="#DC2626"
              />
              <Text style={styles.emptyTitle}>Erro ao carregar</Text>
              <Text style={styles.emptySubtitle}>{erro}</Text>
              <TouchableOpacity
                style={styles.clearFiltersButton}
                onPress={handleRecarregar}
              >
                <Text style={styles.clearFiltersText}>Tentar novamente</Text>
              </TouchableOpacity>
            </View>
          ) : filteredEvents.length > 0 ? (
            /* Lista / Grade Responsiva de Eventos */
            <View style={styles.eventsGrid}>
              {filteredEvents.map((item) => {
                const isAdoption = item.category === "adocao";
                const isConfirmed = confirmedIds.includes(item.id);

                return (
                  <View
                    key={item.id}
                    style={[styles.eventCard, getCardWidthStyle()]}
                  >
                    {/* Banner superior do card */}
                    {item.image ? (
                      <Image
                        source={{ uri: item.image }}
                        style={styles.cardImage}
                        resizeMode="cover"
                      />
                    ) : (
                      <View
                        style={[
                          styles.cardBanner,
                          isAdoption
                            ? styles.cardBannerAdoption
                            : styles.cardBannerDonation,
                        ]}
                      >
                        <MaterialCommunityIcons
                          name={isAdoption ? "paw" : "hand-heart-outline"}
                          size={38}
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
                          <Text
                            style={[
                              styles.badgeText,
                              isAdoption
                                ? styles.badgeTextAdoption
                                : styles.badgeTextDonation,
                            ]}
                          >
                            {isAdoption
                              ? "Feira de Adoção"
                              : "Campanha de Doação"}
                          </Text>
                        </View>
                      </View>
                    )}

                    {/* Conteúdo do Card */}
                    <View style={styles.cardBody}>
                      <Text style={styles.ongLabel}>{item.ongName}</Text>
                      <Text style={styles.cardTitle}>{item.title}</Text>
                      <Text style={styles.cardSummary} numberOfLines={3}>
                        {item.summary}
                      </Text>

                      <View style={styles.metaList}>
                        <View style={styles.metaRow}>
                          <MaterialCommunityIcons
                            name="calendar-month-outline"
                            size={17}
                            color="#DC2626"
                          />
                          <Text style={styles.metaText}>
                            {item.date} • {item.time}
                          </Text>
                        </View>

                        <View style={styles.metaRow}>
                          <MaterialCommunityIcons
                            name="map-marker-outline"
                            size={17}
                            color="#DC2626"
                          />
                          <Text style={styles.metaText} numberOfLines={2}>
                            {item.location}{" "}
                            {item.cityState ? `(${item.cityState})` : ""}
                          </Text>
                        </View>
                      </View>
                    </View>

                    {/* Rodapé com ação */}
                    <View style={styles.cardFooter}>
                      <Pressable
                        style={({ hovered }: any) => [
                          styles.cardButton,
                          isConfirmed && styles.cardButtonConfirmed,
                          hovered && !isConfirmed && styles.cardButtonHovered,
                        ]}
                        onPress={() => setSelectedEvent(item)}
                      >
                        <Text style={styles.cardButtonText}>
                          {isConfirmed
                            ? isAdoption
                              ? "Presença Confirmada"
                              : "Apoio Registrado"
                            : "Ver detalhes"}
                        </Text>
                      </Pressable>
                    </View>
                  </View>
                );
              })}
            </View>
          ) : (
            <View style={styles.emptyState}>
              <MaterialCommunityIcons
                name="calendar-search"
                size={48}
                color="#9CA3AF"
              />
              <Text style={styles.emptyTitle}>
                {searchQuery.trim()
                  ? "Nenhum evento encontrado"
                  : "Nenhum evento cadastrado"}
              </Text>
              <Text style={styles.emptySubtitle}>
                {searchQuery.trim()
                  ? "Tente buscar por outra cidade, ONG ou limpar os filtros atuais."
                  : "Ainda não há eventos ou campanhas cadastradas no momento."}
              </Text>
              {searchQuery.trim() || selectedFilter !== "Todos" ? (
                <TouchableOpacity
                  style={styles.clearFiltersButton}
                  onPress={() => {
                    setSelectedFilter("Todos");
                    setSearchQuery("");
                  }}
                >
                  <Text style={styles.clearFiltersText}>Limpar filtros</Text>
                </TouchableOpacity>
              ) : null}
            </View>
          )}
        </View>
      </ScrollView>

      {/* Modal de Detalhes do Evento / Campanha */}
      <Modal
        animationType="fade"
        transparent={true}
        visible={selectedEvent !== null}
        onRequestClose={() => setSelectedEvent(null)}
      >
        <View style={styles.modalOverlay}>
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={() => setSelectedEvent(null)}
          />

          {selectedEvent && (
            <View
              style={[styles.modalCard, isDesktop && styles.modalCardDesktop]}
            >
              <View style={styles.modalHeader}>
                <View
                  style={[
                    styles.badge,
                    selectedEvent.category === "adocao"
                      ? styles.badgeAdoption
                      : styles.badgeDonation,
                  ]}
                >
                  <Text
                    style={[
                      styles.badgeText,
                      selectedEvent.category === "adocao"
                        ? styles.badgeTextAdoption
                        : styles.badgeTextDonation,
                    ]}
                  >
                    {selectedEvent.category === "adocao"
                      ? "Feira de Adoção"
                      : "Campanha de Doação"}
                  </Text>
                </View>

                <TouchableOpacity
                  style={styles.modalCloseIcon}
                  onPress={() => setSelectedEvent(null)}
                  accessibilityLabel="Fechar detalhes"
                >
                  <MaterialCommunityIcons
                    name="close"
                    size={22}
                    color="#4B5563"
                  />
                </TouchableOpacity>
              </View>

              <ScrollView
                style={styles.modalScroll}
                showsVerticalScrollIndicator={false}
              >
                <Text style={styles.modalOng}>{selectedEvent.ongName}</Text>
                <Text style={styles.modalTitle}>{selectedEvent.title}</Text>

                <View style={styles.modalInfoBox}>
                  <View style={styles.metaRow}>
                    <MaterialCommunityIcons
                      name="calendar-month-outline"
                      size={18}
                      color="#DC2626"
                    />
                    <Text style={styles.modalMetaText}>
                      {selectedEvent.date} • {selectedEvent.time}
                    </Text>
                  </View>

                  <View style={styles.metaRow}>
                    <MaterialCommunityIcons
                      name="map-marker-outline"
                      size={18}
                      color="#DC2626"
                    />
                    <Text style={styles.modalMetaText}>
                      {selectedEvent.location}{" "}
                      {selectedEvent.cityState
                        ? `— ${selectedEvent.cityState}`
                        : ""}
                    </Text>
                  </View>
                </View>

                <Text style={styles.modalSectionTitle}>Sobre</Text>
                <Text style={styles.modalDescription}>
                  {selectedEvent.fullDescription}
                </Text>

                {selectedEvent.highlights.length > 0 && (
                  <>
                    <Text style={styles.modalSectionTitle}>
                      {selectedEvent.category === "adocao"
                        ? "O que levar para adotar:"
                        : "Itens mais necessários:"}
                    </Text>
                    <View style={styles.highlightsList}>
                      {selectedEvent.highlights.map((highlight, idx) => (
                        <View key={idx} style={styles.highlightRow}>
                          <MaterialCommunityIcons
                            name="check-circle-outline"
                            size={17}
                            color="#10B981"
                          />
                          <Text style={styles.highlightText}>{highlight}</Text>
                        </View>
                      ))}
                    </View>
                  </>
                )}

                {isSelectedEventConfirmed && (
                  <View style={styles.confirmedBanner}>
                    <MaterialCommunityIcons
                      name="check-circle"
                      size={20}
                      color="#059669"
                    />
                    <Text style={styles.confirmedBannerText}>
                      {selectedEvent.category === "adocao"
                        ? "Sua presença foi confirmada! A ONG agradece o interesse."
                        : "Seu interesse em ajudar foi registrado! Obrigado pelo apoio."}
                    </Text>
                  </View>
                )}
              </ScrollView>

              <View style={styles.modalActions}>
                <Pressable
                  style={({ hovered }: any) => [
                    styles.modalPrimaryButton,
                    isSelectedEventConfirmed && styles.cardButtonConfirmed,
                    hovered &&
                      !isSelectedEventConfirmed &&
                      styles.cardButtonHovered,
                  ]}
                  onPress={() => handleConfirmParticipation(selectedEvent.id)}
                >
                  <Text style={styles.modalPrimaryButtonText}>
                    {isSelectedEventConfirmed
                      ? selectedEvent.category === "adocao"
                        ? "Presença Confirmada"
                        : "Apoio Registrado"
                      : selectedEvent.category === "adocao"
                        ? "Confirmar Presença"
                        : "Quero Contribuir"}
                  </Text>
                </Pressable>

                <TouchableOpacity
                  style={styles.modalSecondaryButton}
                  onPress={() => setSelectedEvent(null)}
                >
                  <Text style={styles.modalSecondaryButtonText}>Fechar</Text>
                </TouchableOpacity>
              </View>
            </View>
          )}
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
  scrollContent: {
    padding: 16,
    paddingBottom: 40,
  },
  desktopWrapper: {
    width: "100%",
    maxWidth: 1200,
    alignSelf: "center",
  },
  mobileWrapper: {
    width: "100%",
  },
  searchContainerMobile: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#D1D5DB",
    borderRadius: 8,
    paddingHorizontal: 12,
    height: 44,
    marginBottom: 16,
    backgroundColor: "#FFFFFF",
  },
  searchInput: {
    flex: 1,
    height: "100%",
    color: "#111827",
  },
  topSection: {
    marginBottom: 20,
  },
  title: {
    fontSize: 25,
    fontFamily: "Fredoka-Bold",
    fontWeight: "bold",
    color: "#DC2626",
    marginBottom: 6,
  },
  subtitle: {
    fontSize: 15,
    color: "#4B5563",
    lineHeight: 21,
    marginBottom: 16,
  },
  filtersRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
  },
  filterChip: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: "#D1D5DB",
    backgroundColor: "#FFFFFF",
  },
  filterChipActive: {
    backgroundColor: "#DC2626",
    borderColor: "#DC2626",
  },
  filterChipText: {
    fontSize: 14,
    fontWeight: "600",
    color: "#374151",
  },
  filterChipTextActive: {
    color: "#FFFFFF",
  },
  feedbackContainer: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 48,
    paddingHorizontal: 20,
  },
  feedbackText: {
    fontSize: 15,
    color: "#4B5563",
    marginTop: 12,
    fontWeight: "500",
  },
  eventsGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 16,
    width: "100%",
  },
  eventCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "#E5E7EB",
    overflow: "hidden",
    justifyContent: "space-between",
    flexGrow: 0,
    flexShrink: 0,
  },
  cardMobile: {
    width: "100%",
  },
  cardDesktopTwoCols: {
    width: "48.5%",
    minWidth: 300,
  },
  cardDesktopThreeCols: {
    width: "31.8%",
    minWidth: 280,
  },
  cardImage: {
    width: "100%",
    height: 150,
    backgroundColor: "#F3F4F6",
  },
  cardBanner: {
    paddingHorizontal: 16,
    paddingVertical: 18,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  cardBannerAdoption: {
    backgroundColor: "#ECFDF5",
  },
  cardBannerDonation: {
    backgroundColor: "#FFFBEB",
  },
  badge: {
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 999,
  },
  badgeAdoption: {
    backgroundColor: "#D1FAE5",
  },
  badgeDonation: {
    backgroundColor: "#FEF3C7",
  },
  badgeText: {
    fontSize: 12,
    fontWeight: "bold",
  },
  badgeTextAdoption: {
    color: "#065F46",
  },
  badgeTextDonation: {
    color: "#92400E",
  },
  cardBody: {
    padding: 16,
    flex: 1,
  },
  ongLabel: {
    fontSize: 12,
    fontWeight: "bold",
    color: "#6B7280",
    textTransform: "uppercase",
    marginBottom: 4,
  },
  cardTitle: {
    fontSize: 18,
    fontFamily: "Fredoka",
    fontWeight: "bold",
    color: "#111827",
    marginBottom: 8,
  },
  cardSummary: {
    fontSize: 14,
    color: "#4B5563",
    lineHeight: 20,
    marginBottom: 14,
  },
  metaList: {
    gap: 8,
  },
  metaRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 8,
  },
  metaText: {
    fontSize: 13,
    color: "#374151",
    fontWeight: "500",
    flex: 1,
    lineHeight: 18,
  },
  cardFooter: {
    paddingHorizontal: 16,
    paddingBottom: 16,
    paddingTop: 4,
  },
  cardButton: {
    backgroundColor: "#DC2626",
    borderRadius: 8,
    paddingVertical: 11,
    paddingHorizontal: 16,
    alignItems: "center",
    width: "100%",
  },
  cardButtonHovered: {
    backgroundColor: "#b51d1d",
  },
  cardButtonConfirmed: {
    backgroundColor: "#10B981",
  },
  cardButtonText: {
    color: "#FFFFFF",
    fontFamily: "Fredoka",
    fontWeight: "bold",
    fontSize: 15,
  },
  emptyState: {
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "#E5E7EB",
    padding: 32,
    alignItems: "center",
    marginTop: 12,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: "bold",
    color: "#111827",
    marginTop: 12,
    marginBottom: 6,
  },
  emptySubtitle: {
    fontSize: 14,
    color: "#6B7280",
    textAlign: "center",
    marginBottom: 16,
  },
  clearFiltersButton: {
    backgroundColor: "#DC2626",
    paddingVertical: 10,
    paddingHorizontal: 20,
    borderRadius: 8,
  },
  clearFiltersText: {
    color: "#FFFFFF",
    fontWeight: "bold",
    fontSize: 14,
  },
  // Modal de Detalhes do Evento
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.5)",
    justifyContent: "center",
    alignItems: "center",
    padding: 16,
  },
  modalCard: {
    width: "100%",
    maxWidth: 420,
    maxHeight: "88%",
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    padding: 20,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 12,
    elevation: 8,
  },
  modalCardDesktop: {
    maxWidth: 560,
    padding: 28,
  },
  modalHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 12,
  },
  modalCloseIcon: {
    padding: 4,
  },
  modalScroll: {
    marginBottom: 16,
  },
  modalOng: {
    fontSize: 13,
    fontWeight: "bold",
    color: "#6B7280",
    textTransform: "uppercase",
    marginBottom: 4,
  },
  modalTitle: {
    fontSize: 21,
    fontFamily: "Fredoka-Bold",
    fontWeight: "bold",
    color: "#111827",
    marginBottom: 14,
  },
  modalInfoBox: {
    backgroundColor: "#F9FAFB",
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#E5E7EB",
    padding: 12,
    gap: 8,
    marginBottom: 16,
  },
  modalMetaText: {
    fontSize: 14,
    color: "#111827",
    fontWeight: "500",
    flex: 1,
    lineHeight: 20,
  },
  modalSectionTitle: {
    fontSize: 15,
    fontWeight: "bold",
    color: "#111827",
    marginBottom: 6,
  },
  modalDescription: {
    fontSize: 14,
    color: "#4B5563",
    lineHeight: 21,
    marginBottom: 16,
  },
  highlightsList: {
    gap: 8,
    marginBottom: 16,
  },
  highlightRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 8,
  },
  highlightText: {
    fontSize: 14,
    color: "#374151",
    flex: 1,
    lineHeight: 20,
  },
  confirmedBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: "#ECFDF5",
    borderWidth: 1,
    borderColor: "#A7F3D0",
    borderRadius: 10,
    padding: 12,
  },
  confirmedBannerText: {
    fontSize: 13,
    color: "#065F46",
    fontWeight: "600",
    flex: 1,
    lineHeight: 18,
  },
  modalActions: {
    gap: 10,
  },
  modalPrimaryButton: {
    backgroundColor: "#DC2626",
    borderRadius: 8,
    paddingVertical: 12,
    paddingHorizontal: 20,
    alignItems: "center",
    width: "100%",
  },
  modalPrimaryButtonText: {
    color: "#FFFFFF",
    fontFamily: "Fredoka",
    fontWeight: "bold",
    fontSize: 16,
  },
  modalSecondaryButton: {
    backgroundColor: "#F3F4F6",
    borderRadius: 8,
    paddingVertical: 11,
    paddingHorizontal: 20,
    alignItems: "center",
    width: "100%",
  },
  modalSecondaryButtonText: {
    color: "#374151",
    fontWeight: "bold",
    fontSize: 15,
  },
});
