import { useFonts } from "expo-font";
import { Stack, useRouter, useSegments } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { onAuthStateChanged, User } from "firebase/auth";
import { useEffect, useState } from "react";
import { View } from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import { auth } from "../firebaseConfig"; // Ajuste o caminho se necessário
import LoadingScreen from "./components/Loading";

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const [loaded, error] = useFonts({
    Fredoka: require("../assets/fonts/Fredoka/static/Fredoka-SemiBold.ttf"),
    "Fredoka-Bold": require("../assets/fonts/Fredoka/static/Fredoka-Bold.ttf"),
    "Fredoka-Thin": require("../assets/fonts/Fredoka/static/Fredoka-Light.ttf"),
    "Fredoka-medium": require("../assets/fonts/Fredoka/static/Fredoka-Regular.ttf"),
  });

  const [initializing, setInitializing] = useState(true);
  const [user, setUser] = useState<User | null>(null);
  const router = useRouter();
  const segments = useSegments();

  // Monitora o estado de autenticação do usuário em tempo real
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      setUser(user);
      if (initializing) {
        setInitializing(false);
      }
    });

    return unsubscribe;
  }, []);

  // Controla o redirecionamento automático com base no login
  useEffect(() => {
    if (initializing || !loaded) return;

    const inAuthGroup = segments[0] === "login" || segments[0] == "cadastro";

    if (
      !user &&
      !inAuthGroup &&
      segments[0] != "(tabs)" &&
      segments[1] != "report"
    ) {
      // Se não estiver logado e não estiver na tela de login, manda para o login
      router.replace("/");
    } else if (user && inAuthGroup) {
      // Se estiver logado e tentar acessar o login, manda para a home (index)
      router.replace("/(tabs)/report");
    }
  }, [user, initializing, loaded, segments]);

  // Esconde a splash screen nativa assim que as fontes carregarem
  useEffect(() => {
    if (loaded || error) {
      SplashScreen.hideAsync();
    }
  }, [loaded, error]);

  // Enquanto as fontes ou a verificação inicial do Firebase estiverem rodando, segura a tela
  if (!loaded && !error) {
    return null;
  }

  // Enquanto o Firebase valida o token salvo, mostra um loading centralizado
  if (initializing) {
    return (
      <View
        style={{
          flex: 1,
          justifyContent: "center",
          alignItems: "center",
          backgroundColor: "#FFFFFF",
        }}
      >
        <LoadingScreen size={"large"} color="#DC2626" message="Carregando..." />
      </View>
    );
  }

  return (
    <>
      <StatusBar style="dark" backgroundColor="#FFFFFF" />
      <SafeAreaProvider>
        <SafeAreaView style={{ flex: 1, backgroundColor: "#FFFFFF" }}>
          <Stack
            screenOptions={{
              animation: "none",
            }}
          >
            <Stack.Screen
              name="login"
              options={{
                headerShown: false,
              }}
            />
            <Stack.Screen name="cadastro" options={{ headerShown: false }} />
            <Stack.Screen name="detail" options={{ headerShown: false }} />
            <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
            <Stack.Screen name="(admin)" options={{ headerShown: false }} />
          </Stack>
        </SafeAreaView>
      </SafeAreaProvider>
    </>
  );
}
