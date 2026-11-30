import MaterialCommunityIcons from "@expo/vector-icons/MaterialCommunityIcons";
import { Tabs } from "expo-router";
import React from "react";
import { StyleSheet, useWindowDimensions } from "react-native";

export default function TabsLayout() {
  const { width } = useWindowDimensions();
  const isDesktop = width > 768;

  return (
    <Tabs
      screenOptions={{
        headerShown: false, // Oculta o header nativo das telas (usamos o nosso Header no desktop)
        tabBarActiveTintColor: "#DC2626", // Vermelho SOS Patas
        tabBarInactiveTintColor: "#6B7280",
        tabBarLabelStyle: styles.tabBarLabel,
        // No Desktop (width > 768px), esconde completamente a barra inferior
        tabBarStyle: isDesktop ? { display: "none" } : styles.tabBarMobile,
      }}
    >
      {/* 1. Aba Adoção (Home - index.tsx) */}
      <Tabs.Screen
        name="index"
        options={{
          title: "Adoção",
          tabBarIcon: ({ color, focused }) => (
            <MaterialCommunityIcons
              name={focused ? "paw" : "paw-outline"}
              size={24}
              color={color}
            />
          ),
        }}
      />

      {/* 2. Aba Eventos (eventos.tsx) */}
      <Tabs.Screen
        name="eventos"
        options={{
          title: "Eventos",
          tabBarIcon: ({ color, focused }) => (
            <MaterialCommunityIcons
              name={focused ? "calendar-month" : "calendar-month-outline"}
              size={24}
              color={color}
            />
          ),
        }}
      />

      {/* 3. Aba Denúncia (report.tsx) */}
      <Tabs.Screen
        name="report"
        options={{
          title: "Denúncia",
          tabBarIcon: ({ color, focused }) => (
            <MaterialCommunityIcons
              name={focused ? "alert-circle" : "alert-circle-outline"}
              size={24}
              color={color}
            />
          ),
        }}
      />

      {/* 4. Aba Conta (conta.tsx) */}
      <Tabs.Screen
        name="conta"
        options={{
          title: "Conta",
          tabBarIcon: ({ color, focused }) => (
            <MaterialCommunityIcons
              name={focused ? "account" : "account-outline"}
              size={24}
              color={color}
            />
          ),
        }}
      />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  tabBarMobile: {
    height: 62,
    paddingBottom: 8,
    paddingTop: 6,
    backgroundColor: "#FFFFFF",
    borderTopWidth: 1,
    borderTopColor: "#E5E7EB",
    elevation: 8,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: -2 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
  },
  tabBarLabel: {
    fontSize: 12,
    fontWeight: "600",
  },
});
