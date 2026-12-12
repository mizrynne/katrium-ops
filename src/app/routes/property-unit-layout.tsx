import { useMatch } from 'react-router';
import { AnimatePresence, motion } from 'framer-motion';
import UnitManagement from './unit-management';
import { PropertyDetailPage } from '@/features/properties/PropertyDetailPage';

const SPATIAL_TRANSITION = {
  type: 'spring' as const,
  stiffness: 340,
  damping: 34,
  mass: 0.9,
};

export default function PropertyUnitLayout() {
  const detailMatch = useMatch('/units/properties/:propertyId');
  const propertyId = detailMatch?.params.propertyId
    ? Number(detailMatch.params.propertyId)
    : null;

  return (
    <div className="relative overflow-x-clip">
      <AnimatePresence mode="popLayout" initial={false}>
        {propertyId !== null && !Number.isNaN(propertyId) ? (
          <motion.div
            key={`property-detail-${propertyId}`}
            initial={{ x: '100%', opacity: 0.4 }}
            animate={{ x: 0, opacity: 1 }}
            exit={{ x: '100%', opacity: 0 }}
            transition={SPATIAL_TRANSITION}
            className="w-full"
          >
            <PropertyDetailPage propertyId={propertyId} />
          </motion.div>
        ) : (
          <motion.div
            key="property-unit-index"
            initial={{ x: '-28%', opacity: 0.4 }}
            animate={{ x: 0, opacity: 1 }}
            exit={{ x: '-28%', opacity: 0 }}
            transition={SPATIAL_TRANSITION}
            className="w-full"
          >
            <UnitManagement />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
