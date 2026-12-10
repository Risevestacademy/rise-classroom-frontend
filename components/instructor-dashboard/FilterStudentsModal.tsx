"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

interface FilterStudentsModalProps {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  currentStatusFilter: string;
  // currentSortBy: "name" | "progress" | "grade";
  onApplyFilters: (status: string) => void;
}

export function FilterStudentsModal({
  isOpen,
  onOpenChange,
  currentStatusFilter,
  onApplyFilters,
}: FilterStudentsModalProps) {
  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[420px] p-6 rounded-3xl border-none bg-white shadow-xl">
        {isOpen && (
          <FilterStudentsForm
            currentStatusFilter={currentStatusFilter}
            // currentSortBy={currentSortBy}
            onApplyFilters={onApplyFilters}
            onOpenChange={onOpenChange}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}

function FilterStudentsForm({
  currentStatusFilter,
  onApplyFilters,
  onOpenChange,
}: Pick<
  FilterStudentsModalProps,
  "currentStatusFilter" | "onApplyFilters" | "onOpenChange"
>) {
  const [statusFilter, setStatusFilter] = useState(currentStatusFilter);
  // const [sortBy, setSortBy] = useState<"name" | "progress" | "grade">(currentSortBy);

  const handleApply = () => {
    onApplyFilters(statusFilter);
    onOpenChange(false);
  };

  const handleReset = () => {
    setStatusFilter("All");
    // setSortBy("name");
  };

  return (
    <>
      <DialogHeader>
        <DialogTitle className="text-lg font-bold text-neutral-900">
          Filter & Sort Students
        </DialogTitle>
      </DialogHeader>

      <div className="space-y-5 pt-2">
        <div className="space-y-2">
          <label className="text-xs font-semibold text-neutral-800">
            Filter by Status
          </label>
          <div className="grid grid-cols-3 gap-2">
            {["All", "Active", "Inactive"].map((status) => (
              <button
                key={status}
                onClick={() => setStatusFilter(status)}
                className={`py-2 text-xs font-medium rounded-xl border transition-all cursor-pointer ${
                  statusFilter === status
                    ? "bg-brand-primary text-white border-neutral-900"
                    : "bg-white text-neutral-700 border-neutral-200 hover:bg-neutral-50"
                }`}
              >
                {status}
              </button>
            ))}
          </div>
        </div>

        {/*
        <div className="space-y-2">
          <label className="text-xs font-semibold text-neutral-800">
            Sort by
          </label>
          <div className="grid grid-cols-3 gap-2">
            {([
              { id: "name", label: "Name" },
              { id: "progress", label: "Progress" },
              { id: "grade", label: "Grade" },
            ] as const).map((sort) => (
              <button
                key={sort.id}
                onClick={() => setSortBy(sort.id)}
                className={`py-2 text-xs font-medium rounded-xl border transition-all cursor-pointer ${
                  sortBy === sort.id
                    ? "bg-brand-primary text-white border-neutral-900"
                    : "bg-white text-neutral-700 border-neutral-200 hover:bg-neutral-50"
                }`}
              >
                {sort.label}
              </button>
            ))}
          </div>
        </div>
        */}

        <div className="flex items-center justify-between pt-2">
          <Button variant="tertiary" size="sm" onClick={handleReset}>
            Reset filters
          </Button>
          <Button
            onClick={handleApply}
            variant="primary"
            size="medium"
          >
            Apply Filters
          </Button>
        </div>
      </div>
    </>
  );
}