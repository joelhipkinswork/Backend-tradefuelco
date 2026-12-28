import Ionicons from "@expo/vector-icons/Ionicons";
import * as Haptics from "expo-haptics";
import { forwardRef, useState } from "react";
import {
  ActivityIndicator,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type PressableProps,
  type ScrollViewProps,
  type TextInputProps,
  type TextInputInstance,
  type TextProps,
  type ViewStyle,
} from "react-native";
import { color, font, radius, space } from "@/lib/theme";

export type IconName = React.ComponentProps<typeof Ionicons>["name"];

export function T({ style, weight = "regular", size = 15, tone, ...p }: TextProps & { weight?: keyof typeof font; size?: number; tone?: "muted" | "fuel" | "white" }) {
  const c = tone === "muted" ? color.muted : tone === "fuel" ? color.fuelText : tone === "white" ? "#fff" : color.ink;
  return <Text {...p} style={[{ fontFamily: font[weight], fontSize: size, color: c, lineHeight: Math.round(size * 1.35) }, style]} />;
}

/** Page heading in the site's wide cut. */
export function H1({ children, size = 26 }: { children: React.ReactNode; size?: number }) {
  return <T weight="wideBlack" size={size} style={{ letterSpacing: -0.6 }}>{children}</T>;
}

/** Scrolling page with pull to refresh. */
export function Page({ onRefresh, refreshing = false, children, ...p }: ScrollViewProps & { onRefresh?: () => void; refreshing?: boolean }) {
  return (
    <ScrollView
      {...p}
      style={{ flex: 1, backgroundColor: color.cream }}
      contentContainerStyle={[{ padding: space.lg, gap: space.md, paddingBottom: 48 }, p.contentContainerStyle]}
      keyboardShouldPersistTaps="handled"
      refreshControl={onRefresh ? <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={color.fuel} /> : undefined}
    >
      {children}
    </ScrollView>
  );
}

export function Card({ children, style, onPress }: { children: React.ReactNode; style?: ViewStyle; onPress?: () => void }) {
  const body = <View style={[styles.card, style]}>{children}</View>;
  if (!onPress) return body;
  return (
    <Pressable onPress={onPress} style={({ pressed }) => ({ opacity: pressed ? 0.7 : 1 })} accessibilityRole="button">
      {body}
    </Pressable>
  );
}

type ButtonProps = Omit<PressableProps, "children"> & {
  title: string;
  icon?: IconName;
  /** primary = ink (main action, as on the site), brand = fuel orange with ink text, dark = ink (same as primary). */
  variant?: "primary" | "brand" | "dark" | "secondary" | "outline" | "ghost";
  loading?: boolean;
  small?: boolean;
};

export function Button({ title, icon, variant = "primary", loading, small, disabled, onPress, style, ...p }: ButtonProps) {
  const bg = { primary: color.ink, dark: color.ink, brand: color.fuel, secondary: color.surface2, outline: color.card, ghost: "transparent" }[variant];
  const fg = variant === "primary" || variant === "dark" ? "#fff" : color.ink;
  return (
    <Pressable
      {...p}
      accessibilityRole="button"
      disabled={disabled || loading}
      onPress={(e) => {
        if (Platform.OS !== "web") Haptics.selectionAsync().catch(() => {});
        onPress?.(e);
      }}
      style={({ pressed }) => [
        styles.button,
        small && { height: 36, paddingHorizontal: 14 },
        { backgroundColor: bg, opacity: disabled ? 0.45 : pressed ? 0.8 : 1 },
        variant === "outline" && { borderWidth: 1, borderColor: color.line },
        style as ViewStyle,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={fg} />
      ) : (
        <>
          {icon && <Ionicons name={icon} size={small ? 16 : 18} color={fg} />}
          <T weight="semibold" size={small ? 13 : 15} style={{ color: fg }}>{title}</T>
        </>
      )}
    </Pressable>
  );
}

export const Input = forwardRef<TextInputInstance, TextInputProps & { label?: string }>(function Input({ label, style, onFocus, onBlur, ...p }, ref) {
  const [focused, setFocused] = useState(false);
  return (
    <View style={{ gap: 6 }}>
      {label && <T weight="medium" size={13}>{label}</T>}
      <TextInput
        ref={ref}
        placeholderTextColor={color.muted}
        {...p}
        onFocus={(e) => { setFocused(true); onFocus?.(e); }}
        onBlur={(e) => { setFocused(false); onBlur?.(e); }}
        style={[styles.input, focused && styles.inputFocus, p.multiline && { height: undefined, minHeight: 90, paddingTop: 12, textAlignVertical: "top" }, style]}
      />
    </View>
  );
});

/** Same tones as the dashboard's Badge: soft fill, coloured text, a dot. */
const TONES = {
  gray: [color.surface2, color.muted],
  green: [color.greenBg, color.green],
  amber: [color.amberBg, color.amber],
  red: [color.redBg, color.red],
  blue: [color.blueBg, color.blue],
  fuel: [color.fuelSoft, color.fuelText],
} as const;
export type Tone = keyof typeof TONES;

export function Chip({ label, tone = "gray" }: { label: string; tone?: Tone }) {
  const [bg, fg] = TONES[tone];
  return (
    <View style={{ backgroundColor: bg, borderRadius: radius.pill, paddingHorizontal: 9, paddingVertical: 3, alignSelf: "flex-start", flexDirection: "row", alignItems: "center", gap: 5 }}>
      <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: fg }} />
      <T weight="medium" size={12} style={{ color: fg }}>{label}</T>
    </View>
  );
}

/** Segmented control like the dashboard's tabs: a soft track, the chosen one on a white pill. Scrolls if wide. */
export function Segments<V extends string>({ options, value, onChange, counts }: { options: readonly V[]; value: V; onChange: (v: V) => void; counts?: Partial<Record<V, number>> }) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0 }} contentContainerStyle={styles.track}>
      {options.map((o) => {
        const on = o === value;
        const n = counts?.[o];
        return (
          <Pressable key={o} onPress={() => onChange(o)} accessibilityRole="button" accessibilityState={{ selected: on }}
            style={[styles.segment, on && styles.segmentOn]}>
            <T weight={on ? "semibold" : "medium"} size={13} style={{ color: on ? color.ink : color.muted }}>{o}</T>
            {n !== undefined && (
              <View style={{ backgroundColor: on ? color.fuel : color.card, borderRadius: radius.pill, minWidth: 20, paddingHorizontal: 6, alignItems: "center" }}>
                <T weight="semibold" size={11} style={{ color: color.ink, lineHeight: 18 }}>{n}</T>
              </View>
            )}
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

export function Row({ icon, title, sub, right, onPress }: { icon?: IconName; title: string; sub?: string; right?: React.ReactNode; onPress?: () => void }) {
  return (
    <Pressable onPress={onPress} disabled={!onPress} style={({ pressed }) => [styles.row, { opacity: pressed ? 0.6 : 1 }]} accessibilityRole={onPress ? "button" : undefined}>
      {icon && (
        <View style={styles.rowIcon}>
          <Ionicons name={icon} size={18} color={color.ink} />
        </View>
      )}
      <View style={{ flex: 1, gap: 2 }}>
        <T weight="semibold" numberOfLines={1}>{title}</T>
        {!!sub && <T size={13} tone="muted" numberOfLines={2}>{sub}</T>}
      </View>
      {right}
      {onPress && !right && <Ionicons name="chevron-forward" size={18} color={color.muted} />}
    </Pressable>
  );
}

export function Empty({ icon, title, text }: { icon: IconName; title: string; text?: string }) {
  return (
    <View style={{ alignItems: "center", paddingVertical: 48, paddingHorizontal: 24, gap: 8 }}>
      <View style={[styles.rowIcon, { width: 52, height: 52, borderRadius: 16 }]}>
        <Ionicons name={icon} size={24} color={color.ink} />
      </View>
      <T weight="bold" size={17}>{title}</T>
      {text && <T tone="muted" style={{ textAlign: "center" }}>{text}</T>}
    </View>
  );
}

export function Section({ title, action, children }: { title: string; action?: React.ReactNode; children: React.ReactNode }) {
  return (
    <View style={{ gap: space.sm, marginTop: space.sm }}>
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
        <T weight="semibold" size={12} tone="muted" style={{ textTransform: "uppercase", letterSpacing: 0.8 }}>{title}</T>
        {action}
      </View>
      {children}
    </View>
  );
}

export function Loading() {
  return (
    <View style={{ flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: color.cream }}>
      <ActivityIndicator color={color.fuel} size="large" />
    </View>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: color.card, borderRadius: radius.card, padding: space.lg, gap: space.sm, borderWidth: 1, borderColor: color.line },
  button: { height: 48, borderRadius: radius.pill, paddingHorizontal: 20, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8 },
  input: { height: 48, borderRadius: radius.md, borderWidth: 1, borderColor: color.line, backgroundColor: color.card, paddingHorizontal: 14, fontFamily: font.regular, fontSize: 16, color: color.ink },
  row: { flexDirection: "row", alignItems: "center", gap: space.md, paddingVertical: 10 },
  inputFocus: { borderColor: color.fuel },
  rowIcon: { width: 38, height: 38, borderRadius: radius.md, backgroundColor: color.surface2, alignItems: "center", justifyContent: "center" },
  track: { backgroundColor: color.surface2, borderRadius: radius.pill, padding: 3, gap: 2 },
  segment: { height: 34, paddingHorizontal: 14, borderRadius: radius.pill, flexDirection: "row", alignItems: "center", gap: 6 },
  segmentOn: { backgroundColor: color.card, shadowColor: "#000", shadowOpacity: 0.06, shadowRadius: 3, shadowOffset: { width: 0, height: 1 }, elevation: 1 },
});

/** Title row for a tab screen. */
export function TabTitle({ title, sub, right }: { title: string; sub?: string; right?: React.ReactNode }) {
  return (
    <View style={{ flexDirection: "row", alignItems: "flex-end", justifyContent: "space-between", gap: 8 }}>
      <View style={{ flex: 1 }}>
        <H1>{title}</H1>
        {!!sub && <T size={14} tone="muted">{sub}</T>}
      </View>
      {right}
    </View>
  );
}

/** Search box. */
export function Search({ value, onChangeText, placeholder }: { value: string; onChangeText: (v: string) => void; placeholder: string }) {
  return (
    <View style={[styles.input, { flexDirection: "row", alignItems: "center", gap: 8, height: 44 }]}>
      <Ionicons name="search" size={18} color={color.muted} />
      <TextInput value={value} onChangeText={onChangeText} placeholder={placeholder} placeholderTextColor={color.muted} autoCorrect={false}
        style={{ flex: 1, fontFamily: font.regular, fontSize: 16, color: color.ink, height: 42 }} accessibilityLabel={placeholder} />
      {!!value && (
        <Pressable onPress={() => onChangeText("")} hitSlop={10} accessibilityLabel="Clear search">
          <Ionicons name="close-circle" size={18} color={color.muted} />
        </Pressable>
      )}
    </View>
  );
}

/** The site's orange card with the cut top-right corner (dashboard sidebar "Questions? Call Joel"). */
export function BrandCard({ children, style, onPress }: { children: React.ReactNode; style?: ViewStyle; onPress?: () => void }) {
  return (
    <Pressable onPress={onPress} disabled={!onPress} accessibilityRole={onPress ? "button" : undefined}
      style={({ pressed }) => [{ backgroundColor: color.fuel, borderRadius: radius.card, borderTopRightRadius: radius.brandCorner, padding: space.lg, gap: 4, opacity: pressed ? 0.85 : 1 }, style]}>
      {children}
    </Pressable>
  );
}
