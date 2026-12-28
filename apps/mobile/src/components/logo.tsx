import { View } from "react-native";
import Svg, { Path } from "react-native-svg";
import { T } from "./ui";
import { useColors } from "@/lib/appearance";

/** The wrench-flame mark from tradefuelco.com. */
export function Mark({ size = 30 }: { size?: number }) {
  const color = useColors();
  return (
    <Svg viewBox="-4 -8 128 128" width={size} height={size}>
      <Path fill={color.fuel} d="M45 106V82C27 76 16 61 18 43 20 28 35 22 33 3c13 9 17 21 15 34v10l12 7 12-7V33C70 17 78 5 95-4c-5 18 9 28 9 48 0 18-12 33-29 38v24q0 10-10 10H55q-10 0-10-10z" />
    </Svg>
  );
}

export function Logo({ light }: { light?: boolean }) {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }} accessibilityLabel="Trade Fuel">
      <Mark />
      <T weight="wideBlack" size={19} tone={light ? "white" : undefined} style={{ letterSpacing: -0.4 }}>Trade Fuel</T>
    </View>
  );
}
