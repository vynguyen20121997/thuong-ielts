import type { Metadata } from 'next';
import Diagnostic from '../../../features/diagnostic/ui/Diagnostic';
export const metadata:Metadata={title:"Kiểm tra nền tảng IELTS",description:'Bài kiểm tra 60 phút với Listening, Reading, Grammar và một bài Writing. Nhận nhận xét chi tiết và lộ trình riêng do cô Thương xem và gửi.'};
export default function Page(){return <Diagnostic/>;}
