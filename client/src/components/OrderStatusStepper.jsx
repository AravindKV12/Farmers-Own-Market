import { ClipboardCheck, Package, Truck, Home } from 'lucide-react';

const STEPS = [
  { key: 'Order Placed', label: 'Order Placed', Icon: ClipboardCheck },
  { key: 'Packed', label: 'Packed', Icon: Package },
  { key: 'Out for Delivery', label: 'Out for Delivery', Icon: Truck },
  { key: 'Delivered', label: 'Delivered', Icon: Home },
];

export default function OrderStatusStepper({ status }) {
  const activeIndex = Math.max(
    0,
    STEPS.findIndex((s) => s.key === status)
  );

  return (
    <div className="w-full pt-2">
      <div className="grid grid-cols-4 gap-2 relative">
        {STEPS.map((step, index) => {
          const isCompleted = index <= activeIndex;
          const isCurrent = index === activeIndex;
          const { Icon } = step;

          return (
            <div key={step.key} className="relative flex flex-col items-center text-center">
              {/* Connector line */}
              {index < STEPS.length - 1 && (
                <div
                  className={`hidden sm:block absolute top-4 left-1/2 w-full h-0.5 -z-0 ${
                    index < activeIndex ? 'bg-[#2D6A4F]' : 'bg-[#E6E0D0]'
                  }`}
                />
              )}

              <div
                className={`relative z-10 w-8 h-8 rounded-full flex items-center justify-center border-2 transition-colors ${
                  isCompleted
                    ? 'bg-[#1B4332] border-[#1B4332] text-white'
                    : 'bg-white border-[#DCD4C0] text-[#94A39B]'
                } ${isCurrent ? 'ring-4 ring-[#D8F3DC]' : ''}`}
              >
                <Icon className="w-4 h-4" />
              </div>

              <span
                className={`mt-1.5 text-[11px] sm:text-xs font-semibold leading-tight ${
                  isCompleted ? 'text-[#1B4332]' : 'text-[#8C9990]'
                }`}
              >
                {step.label}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
