import RoomPage from '../../../features/room/components/RoomPage';
export const metadata = { title:'Play | Cut & Out' };
export default async function Page({ params }) {
  const { code } = await params;
  return <RoomPage code={code.toUpperCase()}/>;
}
