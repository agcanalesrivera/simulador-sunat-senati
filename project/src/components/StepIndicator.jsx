function StepIndicator({ currentStep }) {
  const steps = [
    { num: 1, label: 'Datos del Comprobante' },
    { num: 2, label: 'Datos del Adquirente' },
    { num: 3, label: 'Detalle' },
    { num: 4, label: 'Preliminar' },
  ];

  return (
    <div className="flex items-center justify-center mb-6 bg-white p-4 border border-sunat-gray">
      {steps.map((step, index) => (
        <div key={step.num} className="flex items-center">
          <div className="flex items-center">
            <div
              className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold ${
                step.num < currentStep
                  ? 'bg-green-600 text-white'
                  : step.num === currentStep
                  ? 'bg-sunat-navy text-white'
                  : 'bg-gray-300 text-gray-600'
              }`}
            >
              {step.num < currentStep ? '✓' : step.num}
            </div>
            <span
              className={`ml-2 text-xs ${
                step.num <= currentStep ? 'text-sunat-navy font-medium' : 'text-gray-400'
              }`}
            >
              {step.label}
            </span>
          </div>
          {index < steps.length - 1 && (
            <div className={`w-12 h-0.5 mx-2 ${step.num < currentStep ? 'bg-green-600' : 'bg-gray-300'}`}></div>
          )}
        </div>
      ))}
    </div>
  );
}

export default StepIndicator;
