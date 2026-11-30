"use client";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import * as React from "react";

const CardTitle = ({ className = "", children, ...props }: React.HTMLAttributes<HTMLHeadingElement>) => (
  <h3 className={`text-lg font-semibold leading-none tracking-tight ${className}`} {...props}>{children}</h3>
);

const CardFooter = ({ className = "", children, ...props }: React.HTMLAttributes<HTMLDivElement>) => (
  <div className={`flex items-center pt-3 ${className}`} {...props}>{children}</div>
);
import { Building2, Layers, Users, Monitor, Snowflake, Cpu, FlaskConical, Presentation } from "lucide-react";
import { RoomColorStatus } from "@/lib/booking-engine";

interface RoomCardProps {
  room: {
    id: string;
    roomNumber: string;
    building: string;
    floor: string;
    capacity: number;
    features: { name: string }[];
    slotStatus: {
      color: RoomColorStatus;
      label: string;
      pendingCount: number;
    };
  };
  onInspect: () => void;
  onBook: () => void;
}

const colorStyles: Record<RoomColorStatus, string> = {
  WHITE: "bg-white border-slate-200 hover:border-indigo-400",
  GREEN: "bg-emerald-50/70 border-emerald-400 hover:border-emerald-600",
  YELLOW: "bg-amber-50/80 border-amber-400 hover:border-amber-600",
  RED: "bg-rose-50/80 border-rose-400 hover:border-rose-600",
};

const badgeStyles: Record<RoomColorStatus, string> = {
  WHITE: "bg-slate-100 text-slate-700 border-slate-300",
  GREEN: "bg-emerald-100 text-emerald-800 border-emerald-300",
  YELLOW: "bg-amber-100 text-amber-800 border-amber-300",
  RED: "bg-rose-100 text-rose-800 border-rose-300",
};

export function RoomCard({ room, onInspect, onBook }: RoomCardProps) {
  const isBooked = room.slotStatus.color === "RED";

  return (
    <Card
      onClick={onInspect}
      className={`cursor-pointer transition-all duration-200 shadow-sm hover:shadow-md border-2 ${colorStyles[room.slotStatus.color]}`}
    >
      <CardHeader className="pb-2">
        <div className="flex items-start justify-between gap-2">
          <div>
            <CardTitle className="text-lg font-bold text-slate-900">
              Room {room.roomNumber}
            </CardTitle>
            <p className="text-xs text-slate-500 flex items-center gap-1 mt-1">
              <Building2 className="w-3.5 h-3.5" /> {room.building} â€¢{" "}
              <Layers className="w-3.5 h-3.5" /> Floor {room.floor}
            </p>
          </div>
          <Badge variant="outline" className={`text-xs font-medium ${badgeStyles[room.slotStatus.color]}`}>
            {room.slotStatus.label}
          </Badge>
        </div>
      </CardHeader>

      <CardContent className="space-y-3 pb-3">
        <div className="flex items-center gap-2 text-sm font-medium text-slate-700">
          <Users className="w-4 h-4 text-indigo-600" />
          <span>{room.capacity} Seats</span>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {room.features.map((f) => (
            <Badge key={f.name} variant="secondary" className="text-[11px] bg-white/80 text-slate-700 border">
              {f.name}
            </Badge>
          ))}
        </div>
      </CardContent>

      <CardFooter className="pt-2 border-t border-slate-200/60 flex justify-between gap-2">
        <Button
          variant="outline"
          size="sm"
          className="w-full"
          onClick={(e) => {
            e.stopPropagation();
            onInspect();
          }}
        >
          Details
        </Button>
        <Button
          size="sm"
          disabled={isBooked}
          className="w-full bg-indigo-600 hover:bg-indigo-700 text-white"
          onClick={(e) => {
            e.stopPropagation();
            onBook();
          }}
        >
          {isBooked ? "Slot Booked" : room.slotStatus.pendingCount > 0 ? "Join Queue" : "Book Room"}
        </Button>
      </CardFooter>
    </Card>
  );
}