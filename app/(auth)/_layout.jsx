import { Stack } from "expo-router";

export default function AuthLayout() {
    return (
        <Stack screenOptions={{
            headerShown: false,
            animation: "fade",
            gestureEnabled: false,
            headerBackVisible: false,
        }}>
            <Stack.Screen
                name="login"
                options={{ gestureEnabled: false }}
            />
            <Stack.Screen
                name="register"
                options={{ gestureEnabled: false }}
            />
        </Stack>
    );
}
