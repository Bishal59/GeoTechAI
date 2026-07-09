import { createContext } from 'react';
import { SitePhotosSectionProps } from './SitePhotosSection';

export const SitePhotosContext = createContext<SitePhotosSectionProps | null>(null);
