"use client";

import { Badge } from "@/components/ui/badge";
import {
  QUALITY_LABEL,
  RESULT_LABEL,
  qualityBadgeClass,
  resultBadgeClass,
} from "@/lib/evaluation";
import type { Quality, TestResult } from "@/lib/types";
import { cn } from "@/lib/utils";

export function ResultBadge({ result, className }: { result: TestResult; className?: string }) {
  return (
    <Badge variant="outline" className={cn(resultBadgeClass(result), className)}>
      {RESULT_LABEL[result]}
    </Badge>
  );
}

export function QualityBadge({ quality, className }: { quality: Quality; className?: string }) {
  return (
    <Badge variant="outline" className={cn(qualityBadgeClass(quality), className)}>
      {QUALITY_LABEL[quality]}
    </Badge>
  );
}
