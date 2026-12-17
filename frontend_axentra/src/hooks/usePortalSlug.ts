import { useParams } from 'react-router-dom';

export function usePortalSlug(): string {
  const { slug } = useParams();
  return (slug || 'nusa').trim().toLowerCase() || 'nusa';
}
