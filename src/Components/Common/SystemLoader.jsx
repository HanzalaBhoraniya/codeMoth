import React from 'react';

// Zero-delay instantaneous loader - shell renders immediately with skeleton shimmers
export const SystemLoader = ({ onComplete }) => {
  React.useEffect(() => {
    if (onComplete) onComplete();
  }, [onComplete]);

  return null;
};
