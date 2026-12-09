'use client';

import { useState, useCallback, useEffect } from 'react';
import Image from 'next/image';
import { Eye, Car, ChevronLeft, ChevronRight, Maximize2, X } from 'lucide-react';

export interface GalleryImage {
  src: string;
  alt: string;
  caption?: string;
  category?: 'exterior' | 'interior';
  objectPosition?: string;
}

interface VehicleGalleryCarouselProps {
  images: GalleryImage[];
  modelName: string;
}

export default function VehicleGalleryCarousel({
  images,
  modelName,
}: VehicleGalleryCarouselProps) {
  const [activeView, setActiveView] = useState<'exterior' | 'interior'>('exterior');
  const [exteriorIndex, setExteriorIndex] = useState(0);
  const [interiorIndex, setInteriorIndex] = useState(0);
  const [isFullscreen, setIsFullscreen] = useState(false);

  // Helper to categorize images if category is not explicitly set
  const isInteriorImg = useCallback((img: GalleryImage) => {
    if (img.category) return img.category === 'interior';
    const lower = (img.src + ' ' + (img.alt || '') + ' ' + (img.caption || '')).toLowerCase();
    return (
      lower.includes('interior') ||
      lower.includes('cockpit') ||
      lower.includes('cluster') ||
      lower.includes('asientos') ||
      lower.includes('cabina') ||
      lower.includes('maletero') ||
      lower.includes('volante') ||
      lower.includes('pantalla')
    );
  }, []);

  const exteriorImages = images.filter((img) => !isInteriorImg(img));
  const interiorImages = images.filter((img) => isInteriorImg(img));

  // If one list is empty, fallback
  const safeExterior = exteriorImages.length > 0 ? exteriorImages : images;
  const safeInterior = interiorImages.length > 0 ? interiorImages : images;

  const currentList = activeView === 'exterior' ? safeExterior : safeInterior;
  const currentIndex = activeView === 'exterior' ? exteriorIndex : interiorIndex;
  const setCurrentIndex = activeView === 'exterior' ? setExteriorIndex : setInteriorIndex;

  const currentPhoto = currentList[currentIndex] || currentList[0];
  const isCutout =
    currentPhoto?.src.toLowerCase().includes('.png') ||
    currentPhoto?.src.toLowerCase().includes('carnival-v2');

  const hasInterior = safeInterior.length > 0 && safeInterior !== safeExterior;

  const prevPhoto = useCallback(() => {
    setCurrentIndex((prev) => (prev > 0 ? prev - 1 : currentList.length - 1));
  }, [currentList.length, setCurrentIndex]);

  const nextPhoto = useCallback(() => {
    setCurrentIndex((prev) => (prev < currentList.length - 1 ? prev + 1 : 0));
  }, [currentList.length, setCurrentIndex]);

  // Keyboard navigation & escape for lightbox
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsFullscreen(false);
      } else if (e.key === 'ArrowLeft') {
        prevPhoto();
      } else if (e.key === 'ArrowRight') {
        nextPhoto();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [prevPhoto, nextPhoto]);

  if (!images || images.length === 0) {
    return null;
  }

  return (
    <>
      <div
        className="vehicle-view-switcher-card"
        role="region"
        aria-label={`Galería oficial de ${modelName}`}
      >
        {/* Top Header Switcher Bar */}
        <div className="view-switcher-header">
          <div className="view-switcher-label">
            <span className="view-category-badge">
              {activeView === 'exterior' ? 'Vista Exterior' : 'Cabina & Confort Interior'}
            </span>
            <span className="view-counter-badge">
              {currentIndex + 1} de {currentList.length} fotos
            </span>
          </div>

          {hasInterior && (
            <div
              className="view-switcher-pill-group"
              role="tablist"
              aria-label="Vistas del vehículo"
            >
              <button
                type="button"
                role="tab"
                aria-selected={activeView === 'exterior'}
                onClick={() => setActiveView('exterior')}
                className={`view-switcher-btn ${activeView === 'exterior' ? 'is-active' : ''}`}
              >
                <Car size={15} aria-hidden="true" />
                <span>Exterior ({safeExterior.length})</span>
              </button>

              <button
                type="button"
                role="tab"
                aria-selected={activeView === 'interior'}
                onClick={() => setActiveView('interior')}
                className={`view-switcher-btn ${activeView === 'interior' ? 'is-active' : ''}`}
              >
                <Eye size={15} aria-hidden="true" />
                <span>Interior ({safeInterior.length})</span>
              </button>
            </div>
          )}
        </div>

        {/* Main Stage */}
        <div
          className={`view-switcher-stage ${
            isCutout ? 'is-studio-cutout' : 'is-scenic-photo'
          }`}
        >
          {/* Main Vehicle Image Layer */}
          <div className="view-stage-viewport">
            <div
              key={currentPhoto.src}
              className={`view-image-container ${isCutout ? 'is-contain' : 'is-cover'}`}
            >
              <Image
                src={currentPhoto.src}
                alt={currentPhoto.alt || `${modelName} - Foto`}
                fill
                priority={currentIndex === 0}
                fetchPriority={currentIndex === 0 ? 'high' : 'auto'}
                quality={80}
                sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 680px"
                className={isCutout ? 'view-img-cutout' : 'view-img-scenic'}
                style={currentPhoto.objectPosition ? { objectPosition: currentPhoto.objectPosition } : undefined}
              />
            </div>
          </div>

          {/* Navigation Chevrons on Stage */}
          {currentList.length > 1 && (
            <>
              <button
                type="button"
                onClick={prevPhoto}
                className="view-stage-nav-btn view-stage-prev"
                aria-label="Foto anterior"
              >
                <ChevronLeft size={20} aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={nextPhoto}
                className="view-stage-nav-btn view-stage-next"
                aria-label="Siguiente foto"
              >
                <ChevronRight size={20} aria-hidden="true" />
              </button>
            </>
          )}

          {/* Fullscreen Trigger */}
          <button
            type="button"
            onClick={() => setIsFullscreen(true)}
            className="view-stage-expand-btn"
            title="Ampliar foto en pantalla completa"
            aria-label="Ampliar foto"
          >
            <Maximize2 size={16} aria-hidden="true" />
          </button>

          {/* Caption Overlay */}
          {(currentPhoto.caption || currentPhoto.alt) && (
            <div className="view-stage-caption-bar">
              <p className="view-stage-caption-text">
                {currentPhoto.caption || currentPhoto.alt}
              </p>
            </div>
          )}
        </div>

        {/* Sub-Navigation: Thumbnail Strip */}
        {currentList.length > 1 && (
          <div
            className="view-thumbs-container"
            role="tablist"
            aria-label={`Miniaturas de fotos de ${activeView === 'exterior' ? 'exterior' : 'interior'}`}
          >
            <div className="view-thumbs-track">
              {currentList.map((photo, idx) => {
                const photoIsCutout =
                  photo.src.toLowerCase().includes('.png') ||
                  photo.src.toLowerCase().includes('carnival-v2');
                const isSelected = idx === currentIndex;

                return (
                  <button
                    key={`${photo.src}-${idx}`}
                    type="button"
                    role="tab"
                    aria-selected={isSelected}
                    onClick={() => setCurrentIndex(idx)}
                    className={`view-thumb-card ${isSelected ? 'is-selected' : ''} ${
                      photoIsCutout ? 'is-cutout' : ''
                    }`}
                    title={photo.caption || photo.alt || `Foto ${idx + 1}`}
                  >
                    <Image
                      src={photo.src}
                      alt={photo.alt || `Miniatura ${idx + 1}`}
                      fill
                      sizes="80px"
                      className="view-thumb-img"
                      style={photo.objectPosition ? { objectPosition: photo.objectPosition } : undefined}
                    />
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Lightbox / Fullscreen Modal */}
      {isFullscreen && (
        <div
          className="vehicle-lightbox-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label={`Vista ampliada de ${modelName}`}
          onClick={(e) => {
            if (e.target === e.currentTarget) setIsFullscreen(false);
          }}
        >
          <div className="vehicle-lightbox-modal">
            {/* Top Close Bar */}
            <div className="lightbox-top-bar">
              <div className="lightbox-info">
                <span className="lightbox-title">{modelName}</span>
                <span className="lightbox-category-tag">
                  {activeView === 'exterior' ? 'Exterior' : 'Cabina Interior'}
                </span>
                <span className="lightbox-counter">
                  {currentIndex + 1} de {currentList.length}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setIsFullscreen(false)}
                className="lightbox-close-btn"
                aria-label="Cerrar vista completa"
              >
                <X size={22} aria-hidden="true" />
              </button>
            </div>

            {/* Lightbox Stage */}
            <div
              className={`lightbox-stage ${
                isCutout ? 'is-lightbox-cutout' : 'is-lightbox-photo'
              }`}
            >
              <div className={`lightbox-image-box ${isCutout ? 'is-contain-box' : 'is-photo-box'}`}>
                <Image
                  src={currentPhoto.src}
                  alt={currentPhoto.alt || modelName}
                  fill
                  priority
                  sizes="100vw"
                  className={isCutout ? 'lightbox-img-cutout' : 'lightbox-img-scenic'}
                  style={currentPhoto.objectPosition ? { objectPosition: currentPhoto.objectPosition } : undefined}
                />
              </div>

              {currentList.length > 1 && (
                <>
                  <button
                    type="button"
                    onClick={prevPhoto}
                    className="lightbox-nav-btn lightbox-prev"
                    aria-label="Foto anterior"
                  >
                    <ChevronLeft size={28} />
                  </button>
                  <button
                    type="button"
                    onClick={nextPhoto}
                    className="lightbox-nav-btn lightbox-next"
                    aria-label="Siguiente foto"
                  >
                    <ChevronRight size={28} />
                  </button>
                </>
              )}

              {/* Lightbox Caption */}
              {(currentPhoto.caption || currentPhoto.alt) && (
                <div className="lightbox-caption-bar">
                  <p className="lightbox-caption-text">
                    {currentPhoto.caption || currentPhoto.alt}
                  </p>
                </div>
              )}
            </div>

            {/* Lightbox Bottom Thumbnail Strip */}
            {currentList.length > 1 && (
              <div className="lightbox-thumbs-bar">
                <div className="lightbox-thumbs-track">
                  {currentList.map((photo, idx) => {
                    const isSelected = idx === currentIndex;
                    const photoCutout =
                      photo.src.toLowerCase().includes('.png') ||
                      photo.src.toLowerCase().includes('carnival-v2');

                    return (
                      <button
                        key={`lb-${photo.src}-${idx}`}
                        type="button"
                        onClick={() => setCurrentIndex(idx)}
                        className={`lightbox-thumb-btn ${isSelected ? 'is-active' : ''} ${
                          photoCutout ? 'is-cutout' : ''
                        }`}
                        title={photo.caption || photo.alt}
                      >
                        <Image
                          src={photo.src}
                          alt={`Miniatura ${idx + 1}`}
                          fill
                          sizes="60px"
                          className="lightbox-thumb-img"
                        />
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}
