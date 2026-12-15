import { Label, Select } from "@trussworks/react-uswds";

export namespace StartTimeSelect {
    export interface Props {
        startTimes: string[];
        value: string;
        onChange: (value: string) => void;
        disabled?: boolean;
    }
}

export function StartTimeSelect({ startTimes, value, onChange, disabled }: StartTimeSelect.Props) {
    return (
        <div>
            <Label className="font-bold" id="start-time-label" htmlFor="startTime">
                Start Time
            </Label>
            <Select
                className="w-[10rem]"
                id="startTime"
                name="startTime"
                value={startTimes.includes(value) ? value : ""}
                onChange={event => onChange(event.target.value)}
                disabled={disabled}
            >
                <option value="">Any</option>
                {startTimes.map(time => (
                    <option key={time} value={time}>
                        {time}
                    </option>
                ))}
            </Select>
        </div>
    );
}
