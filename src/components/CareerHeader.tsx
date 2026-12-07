import { careerLabel, type ISODate } from '../lib/date';

const START_DATE: ISODate = '2026-08-21';

export function CareerHeader({ today }: { today: ISODate }) {
  return <h1 className="career__count">{careerLabel(START_DATE, today)}</h1>;
}
