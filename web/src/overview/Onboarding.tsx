import { Plus } from 'lucide-react';
import { EmptyShelfArt } from '@/components/illustrations';
import { Section } from '@/components/Section';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';

const STEPS = [
  'Add what is in your fridge, freezer and pantry.',
  'Check this page to see what to eat soon.',
  'Mark items Consumed or Discarded as you go.',
];

export function Onboarding({ onAdd }: { onAdd: () => void }) {
  return (
    <Card>
      <CardContent className="flex flex-col items-center gap-4 text-center">
        <EmptyShelfArt />
        <Section title="Welcome to MYFood">
          <ol className="list-inside list-decimal space-y-1 text-left">
            {STEPS.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ol>
        </Section>
        <Button onClick={onAdd}>
          <Plus aria-hidden="true" /> Add your first item
        </Button>
      </CardContent>
    </Card>
  );
}
