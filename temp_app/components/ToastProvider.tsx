import React, { useEffect } from 'react';
import { View, Text } from 'react-native';
import Animated, { useSharedValue, useAnimatedStyle, withTiming, Easing, withSequence } from 'react-native-reanimated';
import { useInventoryStore } from '../store/inventoryStore';
import { CheckCircle2, AlertCircle, Info } from 'lucide-react-native';

export const ToastProvider = () => {
    const { toast } = useInventoryStore();
    const translateY = useSharedValue(-100);

    useEffect(() => {
        if (toast.visible) {
            translateY.value = withSequence(
                withTiming(50, { duration: 300, easing: Easing.out(Easing.back(1.5)) })
            );
        } else {
            translateY.value = withTiming(-100, { duration: 300 });
        }
    }, [toast.visible]);

    const animatedStyle = useAnimatedStyle(() => {
        return {
            transform: [{ translateY: translateY.value }],
            position: 'absolute',
            top: 0,
            left: 20,
            right: 20,
            zIndex: 1000,
            pointerEvents: 'none' as const,
        };
    });

    let bgClass = "bg-surface border-border-default";
    let Icon = Info;
    let iconColor = "#6872D9";

    if (toast.type === 'success') {
        bgClass = "bg-[#10b981]/20 border-[#10b981]/50";
        Icon = CheckCircle2;
        iconColor = "#10b981";
    } else if (toast.type === 'error') {
        bgClass = "bg-[#f43f5e]/20 border-[#f43f5e]/50";
        Icon = AlertCircle;
        iconColor = "#f43f5e";
    }

    return (
        <Animated.View style={animatedStyle} pointerEvents="none">
            <View
                style={{ pointerEvents: 'none' }}
                className={`px-4 py-3 rounded-2xl flex-row items-center border shadow-[0_10px_30px_rgba(0,0,0,0.5)] ${bgClass}`}
            >
                <Icon size={20} color={iconColor} />
                <Text className="text-foreground ml-3 font-semibold text-sm flex-1">{toast.message}</Text>
            </View>
        </Animated.View>
    );
};
