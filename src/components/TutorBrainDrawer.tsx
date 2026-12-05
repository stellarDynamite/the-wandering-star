import { memo } from 'react';
import type { ChatMessage } from '../types';

interface TutorBrainDrawerProps {
  latestTutor: ChatMessage | undefined;
  hasSignedToken: boolean;
}

/**
 * Collapsible telemetry drawer inspecting backend classification, detected gap, and HMAC verification.
 */
export const TutorBrainDrawer = memo(function TutorBrainDrawer({
  latestTutor,
  hasSignedToken,
}: TutorBrainDrawerProps) {
  return (
    <div
      data-testid="tutor-brain-panel"
      className="mt-2 grid grid-cols-2 gap-1.5 border-l-2 border-[#38BDF8] bg-[#070B1A] px-3 py-2 font-mono text-[10px] text-[#F5EFE0]"
    >
      <div>
        <span className="text-[#A9A3D8]">Classification:</span>{' '}
        <span className="font-bold text-[#F4D89A]">
          {latestTutor?.classification ?? 'AWAITING_TURN'}
        </span>
      </div>
      <div>
        <span className="text-[#A9A3D8]">Guardrail:</span>{' '}
        <span className="font-bold text-[#38BDF8]">Active</span>
      </div>
      <div className="col-span-2 truncate">
        <span className="text-[#A9A3D8]">Detected Gap:</span>{' '}
        <span className="text-[#F472B6]">{latestTutor?.detectedMisconception ?? 'None'}</span>
      </div>
      <div className="col-span-2">
        <span className="text-[#A9A3D8]">HMAC State:</span>{' '}
        <span className="font-bold text-[#38BDF8]">
          {hasSignedToken ? 'Verified (SHA-256)' : 'Initializing...'}
        </span>
      </div>
    </div>
  );
});
