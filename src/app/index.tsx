import { router } from 'expo-router';

import { AppText, Button, Screen } from '@/components/ui';

// Placeholder until the Calendar screen (step 10).
export default function Index() {
  return (
    <Screen>
      <AppText variant="heading">Dolcio</AppText>
      <Button label="Preview" variant="secondary" onPress={() => router.push('/preview')} />
    </Screen>
  );
}
