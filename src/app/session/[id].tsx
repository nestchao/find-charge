import { useEffect, useRef, useState } from 'react';
import {
  StyleSheet,
  TouchableOpacity,
  View,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import { useChargingSession } from '@/hooks/use-charging-session';

const SIMULATION_KW = 7.2;

export default function ActiveSessionScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { stopCharging, submitting } = useChargingSession();
  const [elapsed, setElapsed] = useState(0);
  const [energyKwh, setEnergyKwh] = useState(0);
  const [stopping, setStopping] = useState(false);
  const startTime = useRef<number>(0);
  useEffect(() => {
    startTime.current = Date.now();
  }, []);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    intervalRef.current = setInterval(() => {
      const seconds = (Date.now() - startTime.current) / 1000;
      setElapsed(seconds);
      setEnergyKwh((seconds / 3600) * SIMULATION_KW);
    }, 1000);

    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, []);

  async function handleStop() {
    if (stopping || !id) return;
    setStopping(true);
    try {
      const roundedKwh = Math.round(energyKwh * 10) / 10;
      const session = await stopCharging(id, roundedKwh);
      router.replace(`/payment/${session.id}`);
    } catch {
      setStopping(false);
    }
  }

  function formatTime(seconds: number) {
    const m = Math.floor(seconds / 60);
    const s = Math.floor(seconds % 60);
    return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  }

  return (
    <ThemedView style={styles.container}>
      <Stack.Screen
        options={{
          headerShown: true,
          title: 'Charging',
          headerBackVisible: false,
          gestureEnabled: false,
        }}
      />

      <SafeAreaView edges={['bottom']} style={styles.content}>
        <View style={styles.statusRow}>
          <View style={styles.chargingDot} />
          <ThemedText style={styles.statusText}>Charging</ThemedText>
        </View>

        <ThemedText style={styles.kwhValue}>{energyKwh.toFixed(1)}</ThemedText>
        <ThemedText themeColor="textSecondary" style={styles.kwhLabel}>
          kWh
        </ThemedText>

        <ThemedText style={styles.timer}>{formatTime(elapsed)}</ThemedText>
        <ThemedText themeColor="textSecondary" style={styles.timerLabel}>
          {SIMULATION_KW} kW · Time elapsed
        </ThemedText>

        <View style={styles.infoRow}>
          <ThemedText themeColor="textSecondary" style={styles.infoLabel}>
            Rate
          </ThemedText>
          <ThemedText style={styles.infoValue}>RM 0.50 / kWh</ThemedText>
        </View>

        <View style={styles.infoRow}>
          <ThemedText themeColor="textSecondary" style={styles.infoLabel}>
            Estimated cost
          </ThemedText>
          <ThemedText style={styles.infoValue}>
            RM {(energyKwh * 0.5).toFixed(2)}
          </ThemedText>
        </View>

        <TouchableOpacity
          style={[styles.stopButton, stopping && styles.stopButtonDisabled]}
          onPress={handleStop}
          disabled={stopping || submitting}
        >
          {stopping || submitting ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <ThemedText style={styles.stopButtonText}>Stop Charging</ThemedText>
          )}
        </TouchableOpacity>
      </SafeAreaView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  content: {
    flex: 1,
    padding: Spacing.four,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.two,
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    marginBottom: Spacing.four,
  },
  chargingDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: '#22c55e',
  },
  statusText: {
    fontSize: 18,
    fontWeight: '600',
  },
  kwhValue: {
    fontSize: 64,
    fontWeight: '700',
  },
  kwhLabel: {
    fontSize: 16,
    marginTop: -Spacing.two,
  },
  timer: {
    fontSize: 24,
    fontWeight: '600',
    marginTop: Spacing.three,
  },
  timerLabel: {
    fontSize: 13,
  },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    width: '100%',
    paddingHorizontal: Spacing.four,
    marginTop: Spacing.two,
  },
  infoLabel: {
    fontSize: 14,
  },
  infoValue: {
    fontSize: 14,
    fontWeight: '600',
  },
  stopButton: {
    backgroundColor: '#ef4444',
    paddingVertical: 16,
    paddingHorizontal: Spacing.six,
    borderRadius: 12,
    marginTop: Spacing.four,
    minWidth: 200,
    alignItems: 'center',
  },
  stopButtonDisabled: {
    opacity: 0.6,
  },
  stopButtonText: {
    color: '#fff',
    fontWeight: '700',
    fontSize: 16,
  },
});
