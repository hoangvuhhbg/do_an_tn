import usePageTitle from '../hooks/usePageTitle.js';
import EmptyState from '../components/EmptyState.jsx';
import Button from '../components/Button.jsx';

export default function NotFound() {
  usePageTitle('Page not found');
  return (
    <EmptyState className="min-h-[70vh]" title="Page not found"
      description="The page you requested does not exist or has been moved."
      action={<Button to="/">Back to home</Button>} />
  );
}
