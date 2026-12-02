type StepIndicatorProps = {
  currentStep: number;
  totalSteps: number;
  stepTitles?: string[];
};

export default function StepIndicator({ currentStep, totalSteps, stepTitles }: StepIndicatorProps) {
  return (
    <div className="mb-5 sm:mb-8 w-full px-1">
      <div className="nss-step-indicator !mb-2 flex flex-row items-center justify-center py-1 max-w-full">
        {Array.from({ length: totalSteps }, (_, index) => {
          const stepNumber = index + 1
          const isActive = stepNumber === currentStep
          const isCompleted = stepNumber < currentStep

          return (
            <div key={stepNumber} className="flex items-center flex-shrink-0">
              <div
                className={`nss-step w-7 h-7 sm:w-9 sm:h-9 flex items-center justify-center rounded-full text-xs sm:text-sm font-bold ${
                  isActive
                    ? "bg-primary text-white border-primary"
                    : isCompleted
                    ? "bg-secondary text-white border-secondary"
                    : "bg-border text-gray-500 border-border"
                }`}
              >
                {isCompleted ? (
                  <svg className="w-3.5 h-3.5 sm:w-5 sm:h-5" fill="currentColor" viewBox="0 0 20 20">
                    <path
                      fillRule="evenodd"
                      d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z"
                      clipRule="evenodd"
                    />
                  </svg>
                ) : (
                  stepNumber
                )}
              </div>
              {stepNumber < totalSteps && (
                <div
                  className={`h-0.5 w-4 sm:w-8 md:w-10 mx-1 sm:mx-2 ${
                    stepNumber < currentStep ? "bg-secondary" : "bg-border"
                  }`}
                />
              )}
            </div>
          )
        })}
      </div>
      {stepTitles && stepTitles[currentStep - 1] && (
        <p className="text-center text-xs sm:text-sm font-medium text-muted-foreground">
          Step {currentStep} of {totalSteps}: <span className="text-foreground">{stepTitles[currentStep - 1]}</span>
        </p>
      )}
    </div>
  )
}
