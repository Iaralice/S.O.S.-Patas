import MaterialCommunityIcons from "@expo/vector-icons/MaterialCommunityIcons";
import * as ImagePicker from "expo-image-picker";
import { useLocalSearchParams } from "expo-router";
import { addDoc, collection, Timestamp } from "firebase/firestore";
import React, { useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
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
import { auth, db } from "../../firebaseConfig";
import Header from "../components/Header";

// ============================================================================
// CONFIGURAÇÃO DO FIRESTORE — ESTRUTURA DA COLEÇÃO DE DENÚNCIAS
// ============================================================================
const FIRESTORE_CONFIG = {
  collectionName: "Denuncias", // Edite caso o nome da coleção no Firestore seja 'Denuncia'
  fields: {
    cep: "Cep",
    rua: "Rua",
    bairro: "Bairro",
    cidade: "Cidade",
    estado: "Estado",
    animal: "Animal",
    descricao: "Descricao",
    fotos: "Fotos",
    dataRegistro: "DataRegistro",
    usuarioId: "UsuarioId",
    usuarioNome: "UsuarioNome",
    usuarioEmail: "UsuarioEmail",
    status: "Status",
  },
};

const ANIMAL_OPTIONS = ["Cachorro", "Gato", "Ave", "Cavalo", "Outro"];
const MAX_FOTOS = 4;

export default function Denuncia() {
  const { isNoAuth } = useLocalSearchParams();
  const { width } = useWindowDimensions();
  const isDesktop = width > 768;
  const isWeb = Platform.OS === "web";

  // Estados do formulário
  const [cep, setCep] = useState("");
  const [rua, setRua] = useState("");
  const [bairro, setBairro] = useState("");
  const [cidade, setCidade] = useState("");
  const [estado, setEstado] = useState("");
  const [animalSelecionado, setAnimalSelecionado] = useState("");
  const [outroAnimal, setOutroAnimal] = useState("");
  const [descricao, setDescricao] = useState("");
  const [fotos, setFotos] = useState<string[]>([]);

  const [erro, setErro] = useState("");
  const [erroFoto, setErroFoto] = useState("");
  const [isEnviando, setIsEnviando] = useState(false);
  const [modalVisible, setModalVisible] = useState(false);
  const [previewFotoUri, setPreviewFotoUri] = useState<string | null>(null);

  const outroInputRef = useRef<TextInput>(null);

  const animalFinal =
    animalSelecionado === "Outro" ? outroAnimal.trim() : animalSelecionado;

  // Formata automaticamente o CEP (00000-000)
  const handleCepChange = (text: string) => {
    const digits = text.replace(/\D/g, "").slice(0, 8);
    if (digits.length > 5) {
      setCep(`${digits.slice(0, 5)}-${digits.slice(5)}`);
    } else {
      setCep(digits);
    }
  };

  const mostrarAvisoPermissao = (mensagem: string) => {
    setErroFoto(mensagem);
    if (!isWeb) {
      Alert.alert("Permissão necessária", mensagem);
    }
  };

  // Escolher fotos da galeria (Mobile e Web)
  const handleEscolherDaGaleria = async () => {
    const vagasRestantes = MAX_FOTOS - fotos.length;
    if (vagasRestantes <= 0) {
      setErroFoto(`Você já atingiu o limite máximo de ${MAX_FOTOS} fotos.`);
      return;
    }

    setErroFoto("");

    if (!isWeb) {
      const { status } =
        await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== "granted") {
        mostrarAvisoPermissao(
          "Permita o acesso à galeria nas configurações do celular para anexar fotos.",
        );
        return;
      }
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      allowsMultipleSelection: vagasRestantes > 1,
      selectionLimit: vagasRestantes,
      quality: 0.7,
    });

    if (!result.canceled && result.assets.length > 0) {
      const novasUris = result.assets.map((asset) => asset.uri);
      setFotos((prev) => [...prev, ...novasUris].slice(0, MAX_FOTOS));
    }
  };

  // Tirar foto na hora com a câmera (focado em usuários Mobile)
  const handleTirarFoto = async () => {
    if (fotos.length >= MAX_FOTOS) {
      setErroFoto(`Você já atingiu o limite máximo de ${MAX_FOTOS} fotos.`);
      return;
    }

    setErroFoto("");

    const { status } = await ImagePicker.requestCameraPermissionsAsync();
    if (status !== "granted") {
      mostrarAvisoPermissao(
        "Permita o acesso à câmera nas configurações do celular para tirar uma foto.",
      );
      return;
    }

    const result = await ImagePicker.launchCameraAsync({
      mediaTypes: ["images"],
      quality: 0.7,
    });

    if (!result.canceled && result.assets.length > 0) {
      setFotos((prev) => [...prev, result.assets[0].uri].slice(0, MAX_FOTOS));
    }
  };

  const handleRemoverFoto = (uriParaRemover: string) => {
    setFotos((prev) => prev.filter((uri) => uri !== uriParaRemover));
    setErroFoto("");
    if (previewFotoUri === uriParaRemover) {
      setPreviewFotoUri(null);
    }
  };

  const handleEnviarDenuncia = async () => {
    if (
      !cep.trim() ||
      !rua.trim() ||
      !bairro.trim() ||
      !cidade.trim() ||
      !estado.trim() ||
      !animalSelecionado ||
      !descricao.trim()
    ) {
      setErro(
        "Por favor, preencha todos os campos antes de enviar a denúncia.",
      );
      return;
    }

    if (animalSelecionado === "Outro" && !outroAnimal.trim()) {
      setErro("Por favor, digite qual é o animal no campo abaixo.");
      outroInputRef.current?.focus();
      return;
    }

    try {
      setIsEnviando(true);
      setErro("");

      const currentUser = auth?.currentUser;
      const { collectionName, fields } = FIRESTORE_CONFIG;

      // Grava a ocorrência no Cloud Firestore
      await addDoc(collection(db, collectionName), {
        [fields.cep]: cep.trim(),
        [fields.rua]: rua.trim(),
        [fields.bairro]: bairro.trim(),
        [fields.cidade]: cidade.trim(),
        [fields.estado]: estado.trim().toUpperCase(),
        [fields.animal]: animalFinal,
        [fields.descricao]: descricao.trim(),
        [fields.fotos]: fotos,
        [fields.dataRegistro]: Timestamp.now(),
        [fields.usuarioId]: currentUser?.uid || "anonimo",
        [fields.usuarioNome]: currentUser?.displayName || "Anônimo",
        [fields.usuarioEmail]: currentUser?.email || "",
        [fields.status]: "Pendente",
      });

      setIsEnviando(false);
      setModalVisible(true);
    } catch (error) {
      console.log("Erro ao salvar denúncia no Firestore:", error);
      setIsEnviando(false);
      setErro("Não foi possível registrar a denúncia. Tente novamente.");
    }
  };

  const handleFecharModal = () => {
    setModalVisible(false);
    setCep("");
    setRua("");
    setBairro("");
    setCidade("");
    setEstado("");
    setAnimalSelecionado("");
    setOutroAnimal("");
    setDescricao("");
    setFotos([]);
    setErroFoto("");
  };

  return (
    <View style={styles.container}>
      {/* Header reutilizado nas páginas principais */}
      {isNoAuth != "true" && (
        <Header initialTab="Denúncia" showSearch={false} />
      )}

      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
        >
          <View
            style={isDesktop ? styles.desktopWrapper : styles.mobileWrapper}
          >
            <View
              style={[styles.formCard, isDesktop && styles.formCardDesktop]}
            >
              {/* Cabeçalho do Formulário */}
              <View style={styles.titleSection}>
                <View style={styles.titleRow}>
                  <MaterialCommunityIcons
                    name="alert-circle-outline"
                    size={28}
                    color="#DC2626"
                  />
                  <Text style={styles.title}>Denúncia de Maus-Tratos</Text>
                </View>
                <Text style={styles.subtitle}>
                  Preencha as informações do local e descreva a situação para
                  registrar a ocorrência.
                </Text>
              </View>

              {/* Seção: Endereço Completo */}
              <View style={styles.section}>
                <Text style={styles.sectionTitle}>Endereço do Ocorrido</Text>

                {/* Linha 1: CEP e Rua */}
                <View
                  style={isDesktop ? styles.rowDesktop : styles.columnMobile}
                >
                  <View
                    style={[styles.fieldGroup, isDesktop && styles.cepField]}
                  >
                    <Text style={styles.label}>CEP</Text>
                    <TextInput
                      style={styles.input}
                      placeholder="00000-000"
                      placeholderTextColor="#9CA3AF"
                      keyboardType="numeric"
                      maxLength={9}
                      value={cep}
                      onChangeText={handleCepChange}
                    />
                  </View>

                  <View
                    style={[styles.fieldGroup, isDesktop && styles.flexField]}
                  >
                    <Text style={styles.label}>Rua</Text>
                    <TextInput
                      style={styles.input}
                      placeholder="Ex: Rua das Flores, 123"
                      placeholderTextColor="#9CA3AF"
                      value={rua}
                      onChangeText={setRua}
                    />
                  </View>
                </View>

                {/* Linha 2: Bairro, Cidade e Estado */}
                <View
                  style={isDesktop ? styles.rowDesktop : styles.columnMobile}
                >
                  <View
                    style={[styles.fieldGroup, isDesktop && styles.flexField]}
                  >
                    <Text style={styles.label}>Bairro</Text>
                    <TextInput
                      style={styles.input}
                      placeholder="Ex: Centro"
                      placeholderTextColor="#9CA3AF"
                      value={bairro}
                      onChangeText={setBairro}
                    />
                  </View>

                  <View
                    style={[styles.fieldGroup, isDesktop && styles.flexField]}
                  >
                    <Text style={styles.label}>Cidade</Text>
                    <TextInput
                      style={styles.input}
                      placeholder="Ex: Sobral"
                      placeholderTextColor="#9CA3AF"
                      value={cidade}
                      onChangeText={setCidade}
                    />
                  </View>

                  <View
                    style={[styles.fieldGroup, isDesktop && styles.stateField]}
                  >
                    <Text style={styles.label}>Estado</Text>
                    <TextInput
                      style={styles.input}
                      placeholder="Ex: CE"
                      placeholderTextColor="#9CA3AF"
                      autoCapitalize="characters"
                      maxLength={2}
                      value={estado}
                      onChangeText={(text) => setEstado(text.toUpperCase())}
                    />
                  </View>
                </View>
              </View>

              {/* Seção: Sobre o Animal e Maus-Tratos */}
              <View style={styles.section}>
                <Text style={styles.sectionTitle}>Detalhes da Ocorrência</Text>

                {/* Campo: Qual o animal */}
                <View style={styles.fieldGroup}>
                  <Text style={styles.label}>Qual é o animal?</Text>

                  <View style={styles.chipsContainer}>
                    {ANIMAL_OPTIONS.map((item) => {
                      const isSelected = animalSelecionado === item;

                      return (
                        <TouchableOpacity
                          key={item}
                          activeOpacity={0.7}
                          style={[
                            styles.chip,
                            isSelected && styles.chipSelected,
                          ]}
                          onPress={() => {
                            setAnimalSelecionado(item);
                            if (item === "Outro") {
                              setTimeout(
                                () => outroInputRef.current?.focus(),
                                50,
                              );
                            } else {
                              setOutroAnimal("");
                            }
                          }}
                        >
                          <Text
                            style={[
                              styles.chipText,
                              isSelected && styles.chipTextSelected,
                            ]}
                          >
                            {item}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>

                  <TextInput
                    ref={outroInputRef}
                    style={[
                      styles.input,
                      animalSelecionado === "Outro" && styles.inputHighlighted,
                    ]}
                    placeholder={
                      animalSelecionado === "Outro"
                        ? "Digite qual é o animal (ex: Coelho, Tartaruga...)"
                        : "Ou digite qual é o animal aqui..."
                    }
                    placeholderTextColor="#9CA3AF"
                    value={outroAnimal}
                    onFocus={() => {
                      if (animalSelecionado !== "Outro") {
                        setAnimalSelecionado("Outro");
                      }
                    }}
                    onChangeText={(text) => {
                      setOutroAnimal(text);
                      if (animalSelecionado !== "Outro") {
                        setAnimalSelecionado("Outro");
                      }
                    }}
                  />
                </View>

                {/* Campo: Descrição do tipo de maus-tratos */}
                <View style={styles.fieldGroup}>
                  <Text style={styles.label}>
                    Descrição do tipo de maus-tratos
                  </Text>
                  <TextInput
                    style={[styles.input, styles.textArea]}
                    placeholder="Descreva o que está acontecendo (ex: animal preso sem água ou comida, agressão física, abandono...)"
                    placeholderTextColor="#9CA3AF"
                    multiline
                    numberOfLines={5}
                    textAlignVertical="top"
                    value={descricao}
                    onChangeText={setDescricao}
                  />
                </View>
              </View>

              {/* Seção: Anexo de Fotos e Pré-visualização */}
              <View style={styles.section}>
                <View style={styles.photoHeaderRow}>
                  <Text style={styles.sectionTitle}>Evidências (Opcional)</Text>
                  <Text style={styles.photoCounter}>
                    {fotos.length}/{MAX_FOTOS} fotos
                  </Text>
                </View>
                <Text style={styles.photoHint}>
                  Anexe imagens do local ou do animal. Toque em uma miniatura
                  para ampliar.
                </Text>

                {/* Botões de Seleção: Câmera (Mobile) e Galeria */}
                <View style={styles.photoActionsRow}>
                  {!isWeb && (
                    <TouchableOpacity
                      style={[
                        styles.photoButton,
                        fotos.length >= MAX_FOTOS && styles.photoButtonDisabled,
                      ]}
                      onPress={handleTirarFoto}
                      disabled={fotos.length >= MAX_FOTOS || isEnviando}
                    >
                      <MaterialCommunityIcons
                        name="camera-outline"
                        size={22}
                        color="#DC2626"
                      />
                      <Text style={styles.photoButtonText}>Tirar Foto</Text>
                    </TouchableOpacity>
                  )}

                  <TouchableOpacity
                    style={[
                      styles.photoButton,
                      fotos.length >= MAX_FOTOS && styles.photoButtonDisabled,
                    ]}
                    onPress={handleEscolherDaGaleria}
                    disabled={fotos.length >= MAX_FOTOS || isEnviando}
                  >
                    <MaterialCommunityIcons
                      name="image-plus"
                      size={22}
                      color="#DC2626"
                    />
                    <Text style={styles.photoButtonText}>
                      {isWeb ? "Selecionar Imagens" : "Escolher da Galeria"}
                    </Text>
                  </TouchableOpacity>
                </View>

                {erroFoto ? (
                  <Text style={styles.photoErrorText}>{erroFoto}</Text>
                ) : null}

                {/* Grade de Pré-visualização das Fotos */}
                {fotos.length > 0 && (
                  <View style={styles.previewGrid}>
                    {fotos.map((uri, index) => (
                      <View
                        key={`${uri}-${index}`}
                        style={[
                          styles.previewCard,
                          isDesktop
                            ? styles.previewCardDesktop
                            : styles.previewCardMobile,
                        ]}
                      >
                        <TouchableOpacity
                          activeOpacity={0.85}
                          style={styles.previewTouchable}
                          onPress={() => setPreviewFotoUri(uri)}
                        >
                          <Image
                            source={{ uri }}
                            style={styles.previewImage}
                            resizeMode="cover"
                          />
                        </TouchableOpacity>

                        {/* Botão para remover a foto */}
                        <TouchableOpacity
                          style={styles.removePhotoButton}
                          onPress={() => handleRemoverFoto(uri)}
                          accessibilityLabel="Remover foto"
                          disabled={isEnviando}
                        >
                          <MaterialCommunityIcons
                            name="close"
                            size={16}
                            color="#FFFFFF"
                          />
                        </TouchableOpacity>
                      </View>
                    ))}
                  </View>
                )}
              </View>

              {/* Mensagem de validação, se houver */}
              {erro ? <Text style={styles.errorText}>{erro}</Text> : null}

              {/* Botão de Envio */}
              <Pressable
                style={({ hovered }: any) => [
                  styles.submitButton,
                  hovered && styles.submitButtonHovered,
                  isEnviando && styles.submitButtonDisabled,
                ]}
                onPress={handleEnviarDenuncia}
                disabled={isEnviando}
              >
                {isEnviando ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <Text style={styles.submitButtonText}>
                    Registrar Denúncia
                  </Text>
                )}
              </Pressable>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>

      {/* Modal de Pré-visualização Ampliada da Foto */}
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

            <View style={styles.lightboxActions}>
              <TouchableOpacity
                style={styles.lightboxRemoveButton}
                onPress={() =>
                  previewFotoUri && handleRemoverFoto(previewFotoUri)
                }
              >
                <MaterialCommunityIcons
                  name="trash-can-outline"
                  size={20}
                  color="#FFFFFF"
                />
                <Text style={styles.lightboxButtonText}>Remover</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.lightboxCloseButton}
                onPress={() => setPreviewFotoUri(null)}
              >
                <Text style={styles.lightboxCloseText}>Fechar</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Modal de Confirmação Visual */}
      <Modal
        animationType="fade"
        transparent={true}
        visible={modalVisible}
        onRequestClose={handleFecharModal}
      >
        <View style={styles.modalOverlay}>
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={handleFecharModal}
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

            <Text style={styles.modalTitle}>Denúncia registrada!</Text>
            <Text style={styles.modalMessage}>
              A ocorrência envolvendo{" "}
              <Text style={styles.modalHighlight}>{animalFinal}</Text> no
              endereço em{" "}
              <Text style={styles.modalHighlight}>
                {cidade}/{estado}
              </Text>
              {fotos.length > 0
                ? ` com ${fotos.length} ${
                    fotos.length === 1 ? "foto anexada" : "fotos anexadas"
                  }`
                : ""}{" "}
              foi registrada com sucesso no sistema.
            </Text>

            <Pressable
              style={({ hovered }: any) => [
                styles.modalCloseButton,
                hovered && styles.modalCloseButtonHovered,
              ]}
              onPress={handleFecharModal}
            >
              <Text style={styles.modalCloseButtonText}>Entendido</Text>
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
  scrollContent: {
    padding: 16,
    paddingBottom: 40,
  },
  desktopWrapper: {
    width: "100%",
    maxWidth: 900,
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
  titleSection: {
    marginBottom: 24,
    paddingBottom: 16,
    borderBottomWidth: 2,
    borderBottomColor: "#F3F4F6",
  },
  titleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginBottom: 6,
  },
  title: {
    fontSize: 24,
    fontFamily: "Fredoka-Bold",
    fontWeight: "bold",
    color: "#DC2626",
  },
  subtitle: {
    fontSize: 14,
    color: "#4B5563",
    lineHeight: 20,
  },
  section: {
    marginBottom: 20,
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
  cepField: {
    width: 160,
  },
  stateField: {
    width: 100,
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
  inputHighlighted: {
    borderColor: "#DC2626",
    backgroundColor: "#FFFFFF",
  },
  textArea: {
    minHeight: 120,
    paddingTop: 12,
  },
  chipsContainer: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    marginBottom: 10,
  },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: "#D1D5DB",
    backgroundColor: "#FFFFFF",
  },
  chipSelected: {
    backgroundColor: "#DC2626",
    borderColor: "#DC2626",
  },
  chipText: {
    fontSize: 14,
    fontWeight: "600",
    color: "#374151",
  },
  chipTextSelected: {
    color: "#FFFFFF",
  },
  photoHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  photoCounter: {
    fontSize: 13,
    fontWeight: "600",
    color: "#6B7280",
    marginBottom: 14,
  },
  photoHint: {
    fontSize: 13,
    color: "#6B7280",
    marginTop: -8,
    marginBottom: 12,
  },
  photoActionsRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 12,
  },
  photoButton: {
    flex: 1,
    minWidth: 140,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    borderWidth: 1.5,
    borderStyle: "dashed",
    borderColor: "#DC2626",
    borderRadius: 10,
    paddingVertical: 14,
    paddingHorizontal: 12,
    backgroundColor: "#FEF2F2",
  },
  photoButtonDisabled: {
    opacity: 0.5,
  },
  photoButtonText: {
    fontSize: 14,
    fontWeight: "bold",
    color: "#DC2626",
    textAlign: "center",
  },
  photoErrorText: {
    color: "#DC2626",
    fontSize: 13,
    marginTop: 8,
  },
  previewGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 12,
    marginTop: 16,
  },
  previewCard: {
    borderRadius: 12,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: "#E5E7EB",
    backgroundColor: "#F9FAFB",
    position: "relative",
  },
  previewCardMobile: {
    width: "47%",
    aspectRatio: 1,
    flexGrow: 0,
    flexShrink: 0,
  },
  previewCardDesktop: {
    width: 140,
    height: 140,
    flexGrow: 0,
    flexShrink: 0,
  },
  previewTouchable: {
    width: "100%",
    height: "100%",
  },
  previewImage: {
    width: "100%",
    height: "100%",
  },
  removePhotoButton: {
    position: "absolute",
    top: 6,
    right: 6,
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: "rgba(17, 24, 39, 0.78)",
    alignItems: "center",
    justifyContent: "center",
    zIndex: 5,
  },
  lightboxOverlay: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.85)",
    justifyContent: "center",
    alignItems: "center",
    padding: 16,
  },
  lightboxContent: {
    width: "100%",
    maxWidth: 680,
    alignItems: "center",
  },
  lightboxImage: {
    width: "100%",
    height: 420,
    borderRadius: 12,
    backgroundColor: "#111827",
  },
  lightboxActions: {
    flexDirection: "row",
    gap: 12,
    marginTop: 16,
    width: "100%",
    justifyContent: "center",
  },
  lightboxRemoveButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "#DC2626",
    paddingVertical: 10,
    paddingHorizontal: 18,
    borderRadius: 8,
  },
  lightboxButtonText: {
    color: "#FFFFFF",
    fontWeight: "bold",
    fontSize: 15,
  },
  lightboxCloseButton: {
    backgroundColor: "#FFFFFF",
    paddingVertical: 10,
    paddingHorizontal: 24,
    borderRadius: 8,
  },
  lightboxCloseText: {
    color: "#111827",
    fontWeight: "bold",
    fontSize: 15,
  },
  errorText: {
    color: "#DC2626",
    fontSize: 14,
    fontWeight: "600",
    marginBottom: 14,
    textAlign: "center",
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
  submitButtonDisabled: {
    backgroundColor: "#9CA3AF",
  },
  submitButtonHovered: {
    backgroundColor: "#b51d1d",
  },
  submitButtonText: {
    color: "#F6F6F6",
    fontFamily: "Fredoka",
    fontWeight: "bold",
    fontSize: 16,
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
});
