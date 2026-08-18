import { useState } from "react";
import { LayoutChangeEvent, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Circle, Line, Polyline, Text as SvgText } from "react-native-svg";
import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import { appColors, clamp, getHomeLayoutStyles } from "@/styles/global";
import { useSession } from "@/hooks/useSession";
import type { DayRow } from "@/api";

const STEP_METRES = 0.762;

export default function HistoryScreen() {
    const { days: rows, studyDays, online } = useSession();
    const points = [...rows]
        .filter((r) => r.day_number >= 1 && r.day_number <= studyDays)
        .sort((a, b) => a.day_number - b.day_number);

    const totalSteps = points.reduce((n, r) => n + r.user_steps, 0);
    const km = (totalSteps * STEP_METRES) / 1000;

    const { width, height } = useWindowDimensions();
    const insets = useSafeAreaInsets();
    const { styles } = getHomeLayoutStyles(width, height, insets.top);
    const chartStyles = getChartStyles(width);

    const [graphSize, setGraphSize] = useState({ width: 0, height: 0 });

    const handleGraphLayout = (event: LayoutChangeEvent) => {
        const { width, height } = event.nativeEvent.layout;
        setGraphSize({ width, height });
    };

    return (
        <View style={styles.screen}>
            <View style={chartStyles.card}>
                <View style={[chartStyles.content, online ? null : chartStyles.dimmed]}>
                    <Text style={chartStyles.title}>Step History</Text>
                    <Text style={chartStyles.subtitle}>
                        You&#39;ve walked {km < 10 ? km.toFixed(1) : Math.round(km)} km
                    </Text>

                    <View style={chartStyles.graphWrapper} onLayout={handleGraphLayout}>
                        {graphSize.width > 0 && graphSize.height > 0 ? (
                            <StepLineGraph
                                width={graphSize.width}
                                height={graphSize.height}
                                studyDays={studyDays}
                                points={points}
                            />
                        ) : null}
                    </View>

                    <View style={chartStyles.legend}>
                        <Text style={chartStyles.legendCompanion}>● Companion</Text>
                        <Text style={chartStyles.legendPlayer}>● You</Text>
                    </View>
                </View>

                {online ? null : (
                    <View style={chartStyles.offline}>
                        <MaterialIcons name="wifi-off" size={34} color="#ffffff" />
                        <Text style={chartStyles.offlineText}>
                            Please connect to the internet
                        </Text>
                    </View>
                )}
            </View>
        </View>
    );
}

type StepLineGraphProps = {
    width: number;
    height: number;
    studyDays: number;
    points: DayRow[];
};

function StepLineGraph({ width, height, studyDays, points }: StepLineGraphProps) {
    const padLeft = 38;
    const padRight = 26;
    const padTop = 10;
    const padBottom = 34;

    const plotWidth = width - padLeft - padRight;
    const plotHeight = height - padTop - padBottom;

    const values = points.flatMap((p) => [p.companion_steps, p.user_steps]);
    const peak = Math.max(1000, ...values);
    const tickStep = peak <= 8000 ? 1000 : 2000;
    const maxY = Math.ceil(peak / tickStep) * tickStep;
    const ticks: number[] = [];
    for (let t = 0; t <= maxY; t += tickStep) ticks.push(t);

    const days = Array.from({ length: studyDays }, (_, i) => i + 1);

    const x = (day: number) =>
        padLeft + ((day - 1) / Math.max(1, studyDays - 1)) * plotWidth;
    const y = (steps: number) => padTop + plotHeight - (steps / maxY) * plotHeight;
    const line = (pick: (r: DayRow) => number) =>
        points.map((r) => `${x(r.day_number)},${y(pick(r))}`).join(" ");

    return (
        <Svg width={width} height={height}>
            {ticks.map((t) => (
                <Line
                    key={`grid-${t}`}
                    x1={padLeft}
                    y1={y(t)}
                    x2={padLeft + plotWidth}
                    y2={y(t)}
                    stroke="#c9a97a"
                    strokeWidth={1}
                />
            ))}

            {ticks.map((t) => (
                <SvgText
                    key={`tick-${t}`}
                    x={padLeft - 6}
                    y={y(t) + 4}
                    fontSize="10"
                    fill="#8a6031"
                    textAnchor="end"
                >
                    {t === 0 ? "0" : `${t / 1000}k`}
                </SvgText>
            ))}

            {days.map((day) => (
                <SvgText
                    key={`day-${day}`}
                    x={x(day)}
                    y={padTop + plotHeight + 15}
                    fontSize="10"
                    fill="#8a6031"
                    textAnchor="middle"
                >
                    {day}
                </SvgText>
            ))}

            <SvgText
                x={padLeft + plotWidth / 2}
                y={padTop + plotHeight + 30}
                fontSize="10"
                fill="#8a6031"
                textAnchor="middle"
            >
                Day
            </SvgText>

            <Polyline
                points={line((r) => r.companion_steps)}
                fill="none"
                stroke={appColors.companionPrimary}
                strokeWidth={3}
            />

            <Polyline
                points={line((r) => r.user_steps)}
                fill="none"
                stroke={appColors.playerPrimary}
                strokeWidth={3}
            />

            {points.map((r) => (
                <Circle
                    key={`c-${r.day_number}`}
                    cx={x(r.day_number)}
                    cy={y(r.companion_steps)}
                    r={4}
                    fill={appColors.companionPrimary}
                />
            ))}

            {points.map((r) => (
                <Circle
                    key={`p-${r.day_number}`}
                    cx={x(r.day_number)}
                    cy={y(r.user_steps)}
                    r={4}
                    fill={appColors.playerPrimary}
                />
            ))}
        </Svg>
    );
}

const getChartStyles = (screenWidth: number) =>
    StyleSheet.create({
        card: {
            flex: 1,
            width: "100%",
            backgroundColor: "#f5d7a1",
            borderRadius: clamp(screenWidth * 0.05, 14, 22),
            borderWidth: clamp(screenWidth * 0.008, 2, 3),
            borderColor: appColors.companionSecondary,
            paddingTop: clamp(screenWidth * 0.035, 12, 18),
            paddingBottom: clamp(screenWidth * 0.03, 10, 16),
            paddingHorizontal: clamp(screenWidth * 0.025, 8, 14),
        },

        content: {
            flex: 1,
        },

        title: {
            textAlign: "center",
            fontSize: clamp(screenWidth * 0.031, 11, 14),
            letterSpacing: 3,
            textTransform: "uppercase",
            fontWeight: "800",
            color: "#8a6031",
            marginBottom: clamp(screenWidth * 0.02, 6, 10),
        },

        subtitle: {
            textAlign: "center",
            fontSize: clamp(screenWidth * 0.036, 13, 16),
            fontWeight: "600",
            color: "#4a3b22",
            marginBottom: clamp(screenWidth * 0.025, 8, 12),
        },

        graphWrapper: {
            flex: 1,
            width: "100%",
        },

        legend: {
            flexDirection: "row",
            justifyContent: "center",
            gap: clamp(screenWidth * 0.05, 16, 26),
            marginTop: clamp(screenWidth * 0.01, 4, 8),
        },

        legendCompanion: {
            color: appColors.companionPrimary,
            fontWeight: "700",
            fontSize: clamp(screenWidth * 0.032, 11, 14),
        },

        legendPlayer: {
            color: appColors.playerPrimary,
            fontWeight: "700",
            fontSize: clamp(screenWidth * 0.032, 11, 14),
        },

        dimmed: {
            opacity: 0.25,
        },

        offline: {
            ...StyleSheet.absoluteFillObject,
            alignItems: "center",
            justifyContent: "center",
            gap: clamp(screenWidth * 0.02, 6, 10),
            paddingHorizontal: clamp(screenWidth * 0.06, 20, 32),
            backgroundColor: "rgba(0,0,0,0.35)",
            borderRadius: clamp(screenWidth * 0.05, 14, 22),
        },

        offlineText: {
            color: "#ffffff",
            fontSize: clamp(screenWidth * 0.042, 15, 18),
            fontWeight: "600",
            textAlign: "center",
        },
    });
