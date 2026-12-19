import React from "react";
import { ActivityIndicator, StyleSheet, Text, View } from "react-native";
import { NavigationContainer } from "@react-navigation/native";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";
import { MaterialIcons } from "@expo/vector-icons";
import { AppProvider, useApp } from "./src/context/AppContext";
import type { MainTabParamList, RootStackParamList } from "./src/navigation";
import { LoginScreen } from "./src/screens/LoginScreen";
import { HomeScreen } from "./src/screens/HomeScreen";
import { ScanScreen } from "./src/screens/ScanScreen";
import { RouteScreen } from "./src/screens/RouteScreen";
import { DeliverScreen } from "./src/screens/DeliverScreen";
import { RescheduleScreen } from "./src/screens/RescheduleScreen";
import { HistoryScreen } from "./src/screens/HistoryScreen";
import { COLORS } from "./src/theme";

const Stack = createNativeStackNavigator<RootStackParamList>();
const Tab = createBottomTabNavigator<MainTabParamList>();

function MainTabs() {
  const { queue } = useApp();
  return (
    <Tab.Navigator
      screenOptions={{
        headerStyle: { backgroundColor: COLORS.navy },
        headerTintColor: COLORS.onNavy,
        headerTitleStyle: { fontWeight: "700" },
        tabBarActiveTintColor: COLORS.primary,
        tabBarInactiveTintColor: COLORS.textMuted,
        tabBarStyle: {
          backgroundColor: COLORS.surface,
          borderTopColor: COLORS.border,
          height: 62,
          paddingBottom: 8,
          paddingTop: 6,
        },
        tabBarLabelStyle: {
          fontSize: 12,
          fontWeight: "600",
        },
      }}
    >
      <Tab.Screen
        name="Beranda"
        component={HomeScreen}
        options={{
          title: "SAMPAI Petugas",
          tabBarLabel: "Beranda",
          tabBarIcon: ({ color, size }) => (
            <MaterialIcons name="home" size={size} color={color} />
          ),
        }}
      />
      <Tab.Screen
        name="Scan"
        component={ScanScreen}
        options={{
          title: "Scan QR Paket",
          tabBarLabel: "Scan QR",
          tabBarIcon: ({ color, size }) => (
            <MaterialIcons name="qr-code-scanner" size={size} color={color} />
          ),
        }}
      />
      <Tab.Screen
        name="Rute"
        component={RouteScreen}
        options={{
          title: "Rute Pengantaran",
          tabBarLabel: "Rute",
          tabBarIcon: ({ color, size }) => (
            <MaterialIcons name="near-me" size={size} color={color} />
          ),
        }}
      />
      <Tab.Screen
        name="Riwayat"
        component={HistoryScreen}
        options={{
          title: "Riwayat & Akun",
          tabBarLabel: "Riwayat",
          tabBarBadge: queue.length > 0 ? queue.length : undefined,
          tabBarIcon: ({ color, size }) => (
            <MaterialIcons name="history" size={size} color={color} />
          ),
        }}
      />
    </Tab.Navigator>
  );
}

function RootNavigator() {
  const { booting, user } = useApp();

  if (booting) {
    return (
      <View style={styles.boot}>
        <ActivityIndicator size="large" color={COLORS.onNavy} />
        <Text style={styles.bootText}>Memuat SAMPAI Petugas...</Text>
      </View>
    );
  }

  if (!user) {
    return <LoginScreen />;
  }

  return (
    <NavigationContainer>
      <Stack.Navigator
        screenOptions={{
          headerStyle: { backgroundColor: COLORS.navy },
          headerTintColor: COLORS.onNavy,
          headerTitleStyle: { fontWeight: "700" },
        }}
      >
        <Stack.Screen
          name="MainTabs"
          component={MainTabs}
          options={{ headerShown: false }}
        />
        <Stack.Screen
          name="Deliver"
          component={DeliverScreen}
          options={{ title: "Bukti Terima" }}
        />
        <Stack.Screen
          name="Reschedule"
          component={RescheduleScreen}
          options={{ title: "Jadwalkan Ulang" }}
        />
      </Stack.Navigator>
    </NavigationContainer>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <StatusBar style="light" />
      <AppProvider>
        <RootNavigator />
      </AppProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  boot: {
    flex: 1,
    backgroundColor: COLORS.navy,
    alignItems: "center",
    justifyContent: "center",
    gap: 12,
  },
  bootText: {
    color: COLORS.onNavy,
    fontSize: 15,
    fontWeight: "600",
  },
});
