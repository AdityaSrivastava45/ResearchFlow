import { useNavigate } from 'react-router';
import { Button } from '../../components/ui/Button.js';
import { EmptyState } from '../../components/ui/EmptyState.js';

/** SCR-020: not found / no access screen; never reveals foreign resource existence. */
export function NotFoundScreen() {
  const navigate = useNavigate();

  return (
    <div className="mx-auto max-w-xl py-12">
      <EmptyState
        title="Page not found"
        description="This page does not exist, or you do not have access to it."
        action={
          <Button
            onClick={() => {
              void navigate('/');
            }}
            leadingIcon={<span aria-hidden="true">←</span>}
          >
            Back to dashboard
          </Button>
        }
      />
    </div>
  );
}
