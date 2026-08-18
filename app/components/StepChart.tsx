import Svg, { Circle, Line, Polyline, Text as SvgText } from "react-native-svg";
import { appColors } from "@/styles/global";

const START_HOUR = 9;
const END_HOUR = 21;
const ACTIVE_START = 7;
const ACTIVE_END = 21;

type Props = {
    width: number;
    height: number;
    hourly: number[];
    companionHourly?: number[] | null;
    playerSteps: number;
    companionSteps: number;
};

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

const hourLabel = (h: number) =>
    `${h % 12 === 0 ? 12 : h % 12}${h < 12 ? "am" : "pm"}`;

export default function StepChart({
    width,
    height,
    hourly,
    companionHourly = null,
    playerSteps,
    companionSteps,
}: Props) {
    const padLeft = 38;
    const padRight = 26;
    const padTop = 10;
    const padBottom = 22;
    const plotWidth = width - padLeft - padRight;
    const plotHeight = height - padTop - padBottom;

    const now = new Date();
    const nowHour = now.getHours() + now.getMinutes() / 60;
    const edge = Math.min(END_HOUR, Math.max(START_HOUR, nowHour));
    const marks: number[] = [];
    for (let h = START_HOUR; h < edge; h++) marks.push(h);
    marks.push(edge);

    const accumulate = (series: number[], h: number) => {
        let total = 0;
        for (let i = 0; i <= h && i < series.length; i++) total += series[i] ?? 0;
        return total;
    };

    const cumulative = (h: number) => accumulate(hourly, h);

    const elapsed = clamp01((edge - ACTIVE_START) / (ACTIVE_END - ACTIVE_START));
    const paceAt = (h: number) => {
        if (elapsed <= 0) return 0;
        const f = clamp01((h - ACTIVE_START) / (ACTIVE_END - ACTIVE_START));
        return Math.round(companionSteps * Math.min(1, f / elapsed));
    };

    const hasSeries =
        Array.isArray(companionHourly) && companionHourly.length > 0;

    const player = marks.map((h, i) =>
        i === marks.length - 1
            ? playerSteps
            : Math.min(cumulative(Math.floor(h)), playerSteps)
    );
    const companion = marks.map((h, i) => {
        if (i === marks.length - 1) return companionSteps;
        if (!hasSeries) return paceAt(h);
        return Math.min(
            accumulate(companionHourly as number[], Math.floor(h)),
            companionSteps
        );
    });

    const peak = Math.max(1000, ...player, ...companion);
    const tickStep = peak <= 8000 ? 1000 : 2000;
    const maxY = Math.ceil(peak / tickStep) * tickStep;
    const ticks: number[] = [];
    for (let t = 0; t <= maxY; t += tickStep) ticks.push(t);

    const x = (h: number) =>
        padLeft + ((h - START_HOUR) / (END_HOUR - START_HOUR)) * plotWidth;
    const y = (steps: number) => padTop + plotHeight - (steps / maxY) * plotHeight;
    const line = (series: number[]) =>
        marks.map((h, i) => `${x(h)},${y(series[i])}`).join(" ");

    const last = marks.length - 1;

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

            {[9, 12, 15, 18, 21].map((h) => (
                <SvgText
                    key={`hour-${h}`}
                    x={x(h)}
                    y={padTop + plotHeight + 15}
                    fontSize="10"
                    fill="#8a6031"
                    textAnchor="middle"
                >
                    {hourLabel(h)}
                </SvgText>
            ))}

            <Polyline
                points={line(companion)}
                fill="none"
                stroke={appColors.companionPrimary}
                strokeWidth={3}
            />

            <Polyline
                points={line(player)}
                fill="none"
                stroke={appColors.playerPrimary}
                strokeWidth={3}
            />

            <Circle
                cx={x(marks[last])}
                cy={y(companion[last])}
                r={4}
                fill={appColors.companionPrimary}
            />

            <Circle
                cx={x(marks[last])}
                cy={y(player[last])}
                r={4}
                fill={appColors.playerPrimary}
            />
        </Svg>
    );
}
