import { useCallback, useEffect, useState } from 'react';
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
import { supabase } from '@/lib/supabase';
import { useChargingSession } from '@/hooks/use-charging-session';
import type { ChargingSession } from '@/types/database';

export default function PaymentScreen() {
  const { sessionId } = useLocalSearchParams<{ sessionId: string }>();
  const router = useRouter();
  const { simulatePayment, submitting } = useChargingSession();
  const [session, setSession] = useState<ChargingSession | null>(null);
  const [loading, setLoading] = useState(true);
  const [paid, setPaid] = useState(false);

  useEffect(() => {
    if (!sessionId) return;

    supabase
      .from('charging_sessions')
      .select('*')
      .eq('id', sessionId)
      .single()
      .then(({ data, error }) => {
        if (data) setSession(data as ChargingSession);
        setLoading(false);
      });
  }, [sessionId]);

  const handlePay = useCallback(async () => {
    if (!sessionId) return;
    try {
      await simulatePayment(sessionId);
      setPaid(true);
    } catch (err: any) {
      console.error(err);
    }
  }, [sessionId, simulatePayment]);

  function handleDone() {
    router.replace('/(tabs)');
  }

  if (loading) {
    return (
      <ThemedView style={styles.centered}>
        <ActivityIndicator size="large" />
      </ThemedView>
    );
  }

  if (paid) {
    return (
      <ThemedView style={styles.container}>
        <Stack.Screen options={{ headerShown: false }} />
        <SafeAreaView edges={['bottom']} style={styles.content}>
          <View style={styles.successIcon}>
            <ThemedText style={styles.checkmark}>✓</ThemedText>
          </View>
          <ThemedText style={styles.successTitle}>Payment Successful</ThemedText>
          <ThemedText themeColor="textSecondary" style={styles.successSubtitle}>
            Ref: {session?.payment_ref ?? 'N/A'}
          </ThemedText>
          <TouchableOpacity style={styles.doneButton} onPress={handleDone}>
            <ThemedText style={styles.doneButtonText}>Done</ThemedText>
          </TouchableOpacity>
        </SafeAreaView>
      </ThemedView>
    );
  }

  return (
    <ThemedView style={styles.container}>
      <Stack.Screen
        options={{
          headerShown: true,
          title: 'Payment',
          headerBackVisible: false,
          gestureEnabled: false,
        }}
      />

      <SafeAreaView edges={['bottom']} style={styles.content}>
        <ThemedText style={styles.title}>Session Summary</ThemedText>

        {session?.station_name && (
          <ThemedText themeColor="textSecondary" style={styles.stationName}>
            {session.station_name}
          </ThemedText>
        )}

        <View style={styles.card}>
          <View style={styles.row}>
            <ThemedText themeColor="textSecondary">Energy used</ThemedText>
            <ThemedText style={styles.rowValue}>
              {session?.energy_kwh?.toFixed(1) ?? '-'} kWh
            </ThemedText>
          </View>

          <View style={styles.row}>
            <ThemedText themeColor="textSecondary">Rate</ThemedText>
            <ThemedText style={styles.rowValue}>
              RM {session?.rate_per_kwh?.toFixed(2)} / kWh
            </ThemedText>
          </View>

          <View style={styles.divider} />

          <View style={styles.row}>
            <ThemedText style={styles.totalLabel}>Total</ThemedText>
            <ThemedText style={styles.totalValue}>
              RM {session?.total_cost?.toFixed(2) ?? '-'}
            </ThemedText>
          </View>
        </View>

        <TouchableOpacity
          style={[styles.payButton, submitting && styles.payButtonDisabled]}
          onPress={handlePay}
          disabled={submitting}
        >
          {submitting ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <ThemedText style={styles.payButtonText}>
              Pay RM {session?.total_cost?.toFixed(2) ?? '-'}
            </ThemedText>
          )}
        </TouchableOpacity>

        <ThemedText themeColor="textSecondary" style={styles.mockNote}>
          This is a simulated payment. No actual charge will be made.
        </ThemedText>
      </SafeAreaView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  centered: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  content: {
    flex: 1,
    padding: Spacing.four,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.three,
  },
  title: {
    fontSize: 24,
    fontWeight: '700',
  },
  stationName: {
    fontSize: 14,
    marginTop: -Spacing.two,
  },
  card: {
    width: '100%',
    backgroundColor: 'rgba(0,0,0,0.05)',
    borderRadius: 12,
    padding: Spacing.four,
    gap: Spacing.three,
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  rowValue: {
    fontWeight: '600',
  },
  divider: {
    height: 1,
    backgroundColor: 'rgba(0,0,0,0.1)',
  },
  totalLabel: {
    fontWeight: '700',
    fontSize: 18,
  },
  totalValue: {
    fontWeight: '700',
    fontSize: 18,
    color: '#22c55e',
  },
  payButton: {
    backgroundColor: '#22c55e',
    paddingVertical: 16,
    paddingHorizontal: Spacing.six,
    borderRadius: 12,
    width: '100%',
    alignItems: 'center',
  },
  payButtonDisabled: {
    opacity: 0.6,
  },
  payButtonText: {
    color: '#fff',
    fontWeight: '700',
    fontSize: 16,
  },
  mockNote: {
    fontSize: 12,
    textAlign: 'center',
    fontStyle: 'italic',
  },
  successIcon: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: '#22c55e',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.two,
  },
  checkmark: {
    color: '#fff',
    fontSize: 40,
    fontWeight: '700',
  },
  successTitle: {
    fontSize: 24,
    fontWeight: '700',
  },
  successSubtitle: {
    fontSize: 13,
  },
  doneButton: {
    backgroundColor: '#3b82f6',
    paddingVertical: 14,
    paddingHorizontal: Spacing.six,
    borderRadius: 10,
    marginTop: Spacing.three,
    minWidth: 160,
    alignItems: 'center',
  },
  doneButtonText: {
    color: '#fff',
    fontWeight: '600',
    fontSize: 16,
  },
});
