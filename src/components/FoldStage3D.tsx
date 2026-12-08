import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';
import type { AtmosphereMode, BoxConfig, FlowerStemPlacement } from '../types';
import { PapierFlora3DController, type CameraPreset } from '../engine/boxFold3D';

export interface FoldStage3DHandle {
  captureDataUrl: () => string | null;
  setCameraPreset: (preset: CameraPreset) => void;
  zoomBy: (factor: number) => void;
}

interface FoldStage3DProps {
  box: BoxConfig;
  stems: FlowerStemPlacement[];
  foldProgress: number;
  pureBloomMode?: boolean;
  theme?: 'dark' | 'light';
  atmosphere?: AtmosphereMode;
  autoRotate?: boolean;
  interactive?: boolean;
  paused?: boolean;
  initialPreset?: CameraPreset;
  className?: string;
}

export const FoldStage3D = forwardRef<FoldStage3DHandle, FoldStage3DProps>(
  (
    {
      box,
      stems,
      foldProgress,
      pureBloomMode = false,
      theme = 'light',
      atmosphere = 'morning',
      autoRotate = false,
      interactive = true,
      paused = false,
      initialPreset = 'threeQuarter',
      className = '',
    },
    ref
  ) => {
    const containerRef = useRef<HTMLDivElement | null>(null);
    const controllerRef = useRef<PapierFlora3DController | null>(null);

    useEffect(() => {
      if (!containerRef.current) return;
      const ctrl = new PapierFlora3DController(containerRef.current, {
        theme,
        atmosphere,
        autoRotate,
        interactive,
        initialFold: foldProgress,
        initialPreset,
      });
      controllerRef.current = ctrl;
      return () => {
        ctrl.dispose();
        controllerRef.current = null;
      };
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [interactive]);

    useEffect(() => {
      controllerRef.current?.setAtmosphere(atmosphere);
    }, [atmosphere]);

    useEffect(() => {
      controllerRef.current?.updateScene(box, stems, pureBloomMode);
    }, [box, stems, pureBloomMode]);

    useEffect(() => {
      controllerRef.current?.setFoldProgress(foldProgress);
    }, [foldProgress]);

    useEffect(() => {
      controllerRef.current?.setAutoRotate(autoRotate);
    }, [autoRotate]);

    useEffect(() => {
      controllerRef.current?.setPaused(paused);
    }, [paused]);

    useImperativeHandle(ref, () => ({
      captureDataUrl: () => controllerRef.current?.captureDataUrl() || null,
      setCameraPreset: (preset: CameraPreset) => controllerRef.current?.setCameraPreset(preset),
      zoomBy: (factor: number) => controllerRef.current?.zoomBy(factor),
    }));

    return (
      <div
        ref={containerRef}
        className={`relative w-full h-full select-none ${interactive ? 'touch-none' : ''} ${className}`}
        aria-label="3D 折叠花匣交互预览画布"
      />
    );
  }
);

FoldStage3D.displayName = 'FoldStage3D';
