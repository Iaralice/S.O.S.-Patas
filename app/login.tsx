import { AntDesign } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { signInWithEmailAndPassword } from "firebase/auth";
import { doc, getDoc } from "firebase/firestore";
import React, { useState } from "react";
import {
  Alert,
  Image,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from "react-native";
import { auth, db } from "../firebaseConfig";
import LoadingScreen from "./components/Loading";

// Regex padrão para validar formato de email (usuario@dominio.extensao)
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function Login() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [emailError, setEmailError] = useState("");
  const [passwordError, setPasswordError] = useState("");
  const [isLoading, setisLoading] = useState(false);
  const [isFormOnFocus, setIsFormOnFocus] = useState(false);
  const [isPasswordVisible, setisPasswordVisible] = useState(false);
  const { width } = useWindowDimensions();

  const isDesktop = width > 768;

  const validarEmail = (valor: string): boolean => {
    const emailLimpo = valor.trim();
    if (!emailLimpo) {
      setEmailError("Por favor, insira seu email.");
      return false;
    }
    if (!EMAIL_REGEX.test(emailLimpo)) {
      setEmailError("Insira um email válido (ex: nome@dominio.com).");
      return false;
    }
    setEmailError("");
    return true;
  };

  const realizarLogin = async () => {
    const emailValido = validarEmail(email);
    const senhaValida = password.length > 0;

    if (!senhaValida) {
      setPasswordError("Por favor, insira sua senha.");
    } else {
      setPasswordError("");
    }

    if (!emailValido || !senhaValida) {
      return;
    }

    const emailNormalizado = email.trim().toLowerCase();

    try {
      setisLoading(true);
      const userCredential = await signInWithEmailAndPassword(
        auth,
        emailNormalizado,
        password,
      );

      const userDocRef = doc(db, "Usuarios", userCredential.user.uid);
      const userSnap = await getDoc(userDocRef);

      setisLoading(false);

      if (userSnap.exists() && userSnap.data().isAdmin == true) {
        router.replace("/(admin)");
      } else {
        router.replace("/(tabs)");
      }
    } catch (error) {
      setisLoading(false);
      console.log("erro", error);
      if (Platform.OS === "web") {
        setPasswordError("Email ou senha incorretos. Tente novamente.");
      } else {
        Alert.alert(
          "Erro no Login",
          "Email ou senha incorretos. Tente novamente.",
        );
      }
    }
  };

  return (
    <View style={isDesktop ? styles.containerDesktop : styles.containerMobile}>
      {isLoading && (
        <View
          style={{
            position: "absolute",

            width: "100%",
            height: "100%",
            justifyContent: "center",
            alignItems: "center",
            zIndex: 20,
            elevation: 20,
            backgroundColor: "#F6F7F2",
          }}
        >
          <LoadingScreen />
        </View>
      )}

      <Image
        source={require("../assets/images/loginImage.png")}
        style={
          isDesktop
            ? styles.imageDesktop
            : [
                styles.imageMobile,
                isFormOnFocus ? { display: "none" } : { display: "flex" },
              ]
        }
        resizeMode={isDesktop ? "stretch" : "contain"}
      />

      <View
        style={
          isDesktop
            ? styles.formContainerDesktop
            : [styles.formContainerMobile, isFormOnFocus && { marginTop: -50 }]
        }
      >
        <View style={styles.titleContainer}>
          <Text style={{ fontSize: 38, fontFamily: "Fredoka-Bold" }}>
            <Text
              style={{
                fontSize: 40,
                color: "#DC2626",
                fontFamily: "Fredoka-Bold",
                letterSpacing: 2,
              }}
            >
              SOS
            </Text>{" "}
            Patas
          </Text>
          <Text
            style={{
              fontSize: 20,
              fontFamily: "Fredoka-Thin",
              color: "#676767",
              textAlign: "center",
            }}
          >
            Juntos por um futuro melhor para nossos amigos de quatro patas
          </Text>
        </View>

        <View style={styles.formInputs}>
          <View>
            <TextInput
              placeholder="Insira seu email"
              placeholderTextColor="#9CA3AF"
              value={email}
              onChangeText={(text) => {
                setEmail(text);
                if (emailError) {
                  setEmailError("");
                }
              }}
              onBlur={() => {
                setIsFormOnFocus(false);
                if (email.trim().length > 0) {
                  validarEmail(email);
                }
              }}
              style={[
                styles.input,
                email !== "" && { textTransform: "lowercase" },
                emailError ? styles.inputError : null,
              ]}
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
              autoComplete="email"
              onFocus={({}) => {
                setIsFormOnFocus(true);
              }}
            />
            {emailError ? (
              <Text style={styles.errorText}>{emailError}</Text>
            ) : null}
          </View>

          <View>
            <TextInput
              placeholder="Insira sua senha"
              placeholderTextColor="#9CA3AF"
              value={password}
              onChangeText={(text) => {
                setPassword(text);
                if (passwordError) {
                  setPasswordError("");
                }
              }}
              onFocus={({}) => {
                setIsFormOnFocus(true);
              }}
              onBlur={() => setIsFormOnFocus(false)}
              style={[styles.input, passwordError ? styles.inputError : null]}
              keyboardType="default"
              secureTextEntry={!isPasswordVisible}
            />
            {passwordError ? (
              <Text style={styles.errorText}>{passwordError}</Text>
            ) : null}
            <Pressable
              style={{
                position: "absolute",
                right: 8,
                top: 10,
              }}
              onPress={() => {
                setisPasswordVisible(!isPasswordVisible);
              }}
            >
              <AntDesign
                name={isPasswordVisible ? "eye" : "eye-invisible"}
                size={16}
                color="#cccccc"
              />
            </Pressable>
          </View>

          <Pressable
            style={({ hovered }: any) => [
              {
                backgroundColor: "#DC2626",
                padding: 6,
                justifyContent: "center",
                alignItems: "center",
                borderRadius: 4,
              },
              hovered && { backgroundColor: "#b12020" },
            ]}
            onPress={realizarLogin}
            disabled={isLoading}
          >
            <Text
              style={{ color: "white", fontSize: 24, fontFamily: "Fredoka" }}
            >
              Entrar
            </Text>
          </Pressable>

          <View
            style={{
              alignItems: "center",
              justifyContent: "center",
              flexDirection: "row",
              gap: 4,
            }}
          >
            <Text style={{ fontFamily: "Fredoka-medium" }}>
              Ainda não possui uma conta?
            </Text>
            <Pressable
              onPress={() => {
                console.log("Press");
                router.push("/cadastro");
              }}
            >
              <Text style={{ color: "#DC2626", fontFamily: "Fredoka-medium" }}>
                Cadastre-se aqui
              </Text>
            </Pressable>
          </View>

          <View
            style={{
              alignItems: "center",
              justifyContent: "center",
              flexDirection: "row",
              gap: 4,
            }}
          >
            <Text style={{ fontFamily: "Fredoka-medium" }}>
              Realizar denúncia sem realizar Login?
            </Text>

            <Pressable
              onPress={() => {
                router.push({
                  pathname: "/(tabs)/report",
                  params: { isNoAuth: "true" },
                });
              }}
            >
              <Text style={{ color: "#DC2626", fontFamily: "Fredoka-medium" }}>
                Clique aqui
              </Text>
            </Pressable>
          </View>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  containerDesktop: {
    flex: 2,
    flexDirection: "row",
  },
  containerMobile: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  imageDesktop: {
    width: "60%",
    height: "100%",
  },

  imageMobile: {
    display: "flex",
    zIndex: 1,
    flex: 1,
    height: "33%",
  },
  formContainerDesktop: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: 16,
  },
  formContainerMobile: {
    zIndex: 10,
    backgroundColor: "white",
    flex: 2,
    justifyContent: "center",
    alignItems: "center",
    width: "100%",
  },
  titleContainer: {
    width: "90%",
    justifyContent: "center",
    alignItems: "center",
  },
  formInputs: {
    flexDirection: "column",
    margin: 8,
    gap: 8,
  },
  input: {
    width: 340,
    padding: 8,
    borderWidth: 2,
    borderColor: "#9CA3AF",
    borderRadius: 4,
  },
  inputError: {
    borderColor: "#DC2626",
  },
  errorText: {
    color: "#DC2626",
    fontSize: 13,
    marginTop: 4,
    maxWidth: 340,
  },
});
