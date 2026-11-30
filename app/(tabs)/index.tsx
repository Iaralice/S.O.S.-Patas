import { Ionicons } from "@expo/vector-icons";
import { collection, getDocs, onSnapshot } from "firebase/firestore";
import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  RefreshControl,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from "react-native";
import { db } from "../../firebaseConfig";
import CardPet, { PetData } from "../components/CardPet";
import Header from "../components/Header";

// ============================================================================
// CONFIGURAÇÃO DO FIRESTORE — EDITE AQUI CONFORME A SUA COLEÇÃO NO FIREBASE
// ============================================================================
const FIRESTORE_CONFIG = {
  // 1. Nome exato da coleção no Firestore
  collectionName: "Pets",

  // 2. Nomes exatos dos campos em cada documento da coleção
  fields: {
    name: "Nome", // ex: 'name' ou 'nome'
    age: "IdadeMeses", // ex: 'age' ou 'idade'
    image: "Imagem", // ex: 'image', 'imagem' ou 'foto'
    status: "Status", // ex: 'status' (texto: Disponível, Adotado...)
  },
};

// 3. Mapeamento das cores caso o documento use texto no campo `status`
const STATUS_COLOR_MAP: Record<string, string> = {
  disponivel: "#10B981",
  disponível: "#10B981",
  "em processo de adocao": "#F59E0B",
  "em processo de adoção": "#F59E0B",
  adotado: "#EF4444",
};

// Converte o documento do Firestore para o formato esperado pelo CardPet
function mapDocToPet(id: string, data: Record<string, any>): PetData {
  const { fields } = FIRESTORE_CONFIG;

  const rawStatus =
    typeof data[fields.status] === "string"
      ? data[fields.status].toLowerCase().trim()
      : "";

  const statusColor = STATUS_COLOR_MAP[rawStatus] || "#10B981";

  return {
    id,
    name: data[fields.name] ?? "Sem nome",
    age: data[fields.age] ?? "Idade não informada",
    image: data[fields.image] ?? "",
    statusColor,
  };
}

export default function Index() {
  const [pets, setPets] = useState<PetData[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [erro, setErro] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const { width } = useWindowDimensions();

  // Define se é Desktop (largura maior que 768px)
  const isDesktop = width > 768;
  const numColumns = isDesktop ? 3 : 2;

  // Escuta a coleção configurada no Firestore em tempo real
  useEffect(() => {
    setIsLoading(true);
    setErro("");

    const petsRef = collection(db, FIRESTORE_CONFIG.collectionName);
    const unsubscribe = onSnapshot(
      petsRef,
      (snapshot) => {
        const listaPets: PetData[] = snapshot.docs.map((doc) =>
          mapDocToPet(doc.id, doc.data()),
        );
        setPets(listaPets);
        setIsLoading(false);
        setIsRefreshing(false);
      },
      (error) => {
        console.log("Erro ao buscar pets do Firestore:", error);
        setErro("Não foi possível carregar os pets. Verifique sua conexão.");
        setIsLoading(false);
        setIsRefreshing(false);
      },
    );

    return () => unsubscribe();
  }, []);

  // Recarregamento manual (pull-to-refresh ou botão "Tentar novamente")
  const handleRecarregar = useCallback(async () => {
    try {
      setIsRefreshing(true);
      setErro("");
      const petsRef = collection(db, FIRESTORE_CONFIG.collectionName);
      const snapshot = await getDocs(petsRef);
      const listaPets: PetData[] = snapshot.docs.map((doc) =>
        mapDocToPet(doc.id, doc.data()),
      );
      setPets(listaPets);
    } catch (error) {
      console.log("Erro ao recarregar pets:", error);
      setErro("Não foi possível carregar os pets. Verifique sua conexão.");
    } finally {
      setIsRefreshing(false);
      setIsLoading(false);
    }
  }, []);

  // Normaliza texto (ignora maiúsculas/minúsculas e acentos) para facilitar a busca
  const normalizarTexto = (texto: string) =>
    texto
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .trim();

  // Filtra os pets pelo nome digitado na barra de pesquisa (Desktop ou Mobile)
  const petsFiltrados = useMemo(() => {
    const termo = normalizarTexto(searchQuery);
    if (!termo) return pets;

    return pets.filter((pet) => normalizarTexto(pet.name).includes(termo));
  }, [pets, searchQuery]);

  return (
    <View style={styles.container}>
      {/* Header com busca conectada no Desktop */}
      <Header
        initialTab="Adoção"
        searchValue={searchQuery}
        onSearchChange={setSearchQuery}
      />

      {/* Container Limitado no PC */}
      <View style={isDesktop ? styles.desktopWrapper : styles.mobileWrapper}>
        {/* Exibe a busca acima da lista apenas no Celular (fora do FlatList para não perder foco ao digitar) */}
        {!isDesktop && (
          <View style={styles.mobileSearchWrapper}>
            <View style={styles.searchContainerMobile}>
              <TextInput
                style={styles.searchInput}
                placeholder="Pesquisar pet pelo nome..."
                placeholderTextColor="#9CA3AF"
                value={searchQuery}
                onChangeText={setSearchQuery}
                returnKeyType="search"
              />
              {searchQuery.length > 0 ? (
                <TouchableOpacity
                  onPress={() => setSearchQuery("")}
                  accessibilityLabel="Limpar pesquisa"
                >
                  <Ionicons name="close-circle" size={20} color="#6B7280" />
                </TouchableOpacity>
              ) : (
                <Ionicons name="search" size={20} color="#6B7280" />
              )}
            </View>
          </View>
        )}

        {isLoading ? (
          <View style={styles.feedbackContainer}>
            <ActivityIndicator size="large" color="#DC2626" />
            <Text style={styles.feedbackText}>Carregando pets...</Text>
          </View>
        ) : erro ? (
          <View style={styles.feedbackContainer}>
            <Ionicons name="cloud-offline-outline" size={44} color="#DC2626" />
            <Text style={styles.emptyTitle}>Erro ao carregar</Text>
            <Text style={styles.emptyText}>{erro}</Text>
            <TouchableOpacity
              style={styles.clearButton}
              onPress={handleRecarregar}
            >
              <Text style={styles.clearButtonText}>Tentar novamente</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <FlatList
            showsHorizontalScrollIndicator={false}
            key={numColumns}
            data={petsFiltrados}
            keyExtractor={(item) => item.id}
            numColumns={numColumns}
            columnWrapperStyle={styles.row}
            contentContainerStyle={[
              styles.listContent,
              !isDesktop && styles.listContentMobile,
            ]}
            keyboardShouldPersistTaps="handled"
            refreshControl={
              <RefreshControl
                refreshing={isRefreshing}
                onRefresh={handleRecarregar}
                colors={["#DC2626"]}
                tintColor="#DC2626"
              />
            }
            ListHeaderComponent={
              <View style={styles.topSection}>
                <Text style={styles.title}>Adote seu novo melhor amigo!</Text>
              </View>
            }
            ListEmptyComponent={
              <View style={styles.emptyContainer}>
                <Ionicons name="paw-outline" size={44} color="#9CA3AF" />
                <Text style={styles.emptyTitle}>
                  {searchQuery.trim()
                    ? "Nenhum pet encontrado"
                    : "Nenhum pet cadastrado"}
                </Text>
                <Text style={styles.emptyText}>
                  {searchQuery.trim()
                    ? `Não encontramos nenhum pet com o nome "${searchQuery.trim()}".`
                    : "Ainda não há pets disponíveis para adoção no momento."}
                </Text>
                {searchQuery.trim() ? (
                  <TouchableOpacity
                    style={styles.clearButton}
                    onPress={() => setSearchQuery("")}
                  >
                    <Text style={styles.clearButtonText}>Limpar pesquisa</Text>
                  </TouchableOpacity>
                ) : null}
              </View>
            }
            renderItem={({ item }) => (
              <CardPet pet={item} isDesktop={isDesktop} />
            )}
          />
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F6F7F2",
  },
  // Limita a largura máxima no PC para não esticar na tela inteira
  desktopWrapper: {
    width: "100%",
    maxWidth: 1200,
    alignSelf: "center",
    flex: 1,
  },
  mobileWrapper: {
    flex: 1,
  },
  mobileSearchWrapper: {
    paddingHorizontal: 16,
    paddingTop: 16,
  },
  searchContainerMobile: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#D1D5DB",
    borderRadius: 8,
    paddingHorizontal: 12,
    height: 44,
    backgroundColor: "#FAFAFA",
    gap: 8,
  },
  searchInput: {
    flex: 1,
    height: "100%",
    color: "#111827",
  },
  listContent: {
    paddingHorizontal: 16,
    paddingTop: 20,
    paddingBottom: 40,
  },
  listContentMobile: {
    paddingTop: 14,
  },
  topSection: {
    marginBottom: 16,
  },
  title: {
    fontSize: 25,
    fontFamily: "Fredoka-Bold",
    fontWeight: "bold",
    color: "#DC2626",
  },
  row: {
    justifyContent: "flex-start",
    gap: 16,
  },
  feedbackContainer: {
    flex: 1,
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
  emptyContainer: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 48,
    paddingHorizontal: 20,
  },
  emptyTitle: {
    fontSize: 18,
    fontFamily: "Fredoka",
    fontWeight: "bold",
    color: "#374151",
    marginTop: 12,
    marginBottom: 4,
  },
  emptyText: {
    fontSize: 14,
    color: "#6B7280",
    textAlign: "center",
    marginBottom: 16,
  },
  clearButton: {
    backgroundColor: "#DC2626",
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 8,
  },
  clearButtonText: {
    color: "#FFFFFF",
    fontWeight: "bold",
    fontSize: 14,
  },
});
